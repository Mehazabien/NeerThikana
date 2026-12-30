/**
 * NeerThikana - Landlord Subscriptions & Pricing Plans Routes
 * - Single source of truth imported from utils/planLimits.js
 * - Paid plans require a completed matching payment record (never self-granted!)
 * - Tenants cannot upgrade to landlord plans; demo accounts are read-only (403)
 * - valid_until is computed dynamically from plan duration
 */
const express = require('express');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection } = require('../utils/store');
const { sanitizeString, isValidEnum, sameUserId, createRateLimiter } = require('../utils/security');
const {
  PLANS,
  getPlanByIdOrName,
  computeValidUntil,
  isPlanExpired,
  getUserPlan,
  countActiveListings,
  countDmpFormsThisMonth
} = require('../utils/planLimits');

const ALLOWED_PLAN_IDS = new Set(['free', 'pro', 'enterprise']);

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many subscription changes. Please wait a moment.'
});

// GET /api/subscriptions/plans - Public pricing catalog
router.get('/plans', (req, res) => {
  res.json({ success: true, data: PLANS });
});

// GET /api/subscriptions/usage - Authenticated user's plan & live quota usage
router.get('/usage', requireAuth, (req, res) => {
  try {
    const store = readStore();
    const plan = getUserPlan(store, req.user);
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const activeListings = isAdmin ? 0 : countActiveListings(store, req.user.id);
    const dmpUsed = isAdmin ? 0 : countDmpFormsThisMonth(store, req.user.id);

    res.json({
      success: true,
      data: {
        plan,
        active_listings: activeListings,
        listing_limit: plan.listing_limit,
        dmp_forms_this_month: dmpUsed,
        dmp_monthly_limit: plan.dmp_monthly_limit,
        landlord_seats: plan.landlord_seats,
        is_demo: Boolean(req.user.is_demo)
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading plan usage.' });
  }
});

// GET /api/subscriptions/current - Authenticated user's own subscription only
router.get('/current', requireAuth, (req, res) => {
  try {
    const store = readStore();
    const users = getCollection(store, 'users');
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const user = (isAdmin || req.user.is_demo) ? null : users.find(u => sameUserId(u.id, req.user.id));

    const expired = user ? isPlanExpired(user) : false;
    const effectivePlan = getUserPlan(store, req.user);
    const previousPlan = (expired && user) ? getPlanByIdOrName(user.subscription_plan).name : null;
    const validUntil = (!expired && user && user.plan_valid_until)
      ? user.plan_valid_until
      : computeValidUntil(effectivePlan, user && user.plan_updated_at ? new Date(user.plan_updated_at) : new Date());

    res.json({
      success: true,
      data: {
        user_id: req.user.id,
        plan: effectivePlan,
        status: req.user.is_demo ? 'demo_readonly' : (expired ? 'expired_reverted' : 'active'),
        expired,
        previous_plan: previousPlan,
        valid_until: validUntil
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading subscription.' });
  }
});

// POST /api/subscriptions/select - Update authenticated landlord's own plan
// Paid plans REQUIRE a completed matching demo payment record!
router.post('/select', requireAuth, rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    if (isAdmin) {
      return res.status(400).json({ success: false, message: 'Admin accounts do not use landlord subscriptions.' });
    }
    if (req.user.role !== 'landlord') {
      return res.status(403).json({ success: false, message: 'Only landlord accounts can manage landlord subscription plans.' });
    }

    const planId = sanitizeString(req.body.plan_id, 20).toLowerCase();
    if (!isValidEnum(planId, ALLOWED_PLAN_IDS)) {
      return res.status(400).json({ success: false, message: 'Invalid subscription plan ID.' });
    }

    const selectedPlan = PLANS.find(p => p.id === planId);
    const store = readStore();
    const users = getCollection(store, 'users');
    const payments = getCollection(store, 'payments');
    const user = users.find(u => sameUserId(u.id, req.user.id));

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    const now = new Date();
    // Paid plans require a NEW, unconsumed completed matching checkout record (no old-payment reuse!)
    if (selectedPlan.price_monthly > 0) {
      const unusedPayment = payments.find(p =>
        sameUserId(p.user_id, req.user.id) &&
        p.status === 'completed' &&
        !p.consumed_at &&
        p.plan_id === selectedPlan.id &&
        Number(p.amount) === Number(selectedPlan.price_monthly)
      );
      if (!unusedPayment) {
        return res.status(402).json({
          success: false,
          code: 'PAYMENT_REQUIRED',
          message: `Please complete a new checkout for ${selectedPlan.name} (${selectedPlan.price_bdt}/month) before activating or renewing it.`
        });
      }
      unusedPayment.consumed_at = now.toISOString();
      unusedPayment.consumed_for_plan = selectedPlan.id;
    }

    const validUntil = computeValidUntil(selectedPlan, now);
    user.subscription_plan = selectedPlan.name;
    user.plan_updated_at = now.toISOString();
    user.plan_valid_until = validUntil;
    writeStore(store);

    res.json({
      success: true,
      message: `Successfully updated subscription to ${selectedPlan.name}.`,
      data: {
        user_id: user.id,
        plan: selectedPlan,
        status: 'active',
        valid_until: validUntil
      }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Server error updating subscription.');
  }
});

module.exports = router;
