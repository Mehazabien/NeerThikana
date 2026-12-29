/**
 * NeerThikana - Landlord Subscriptions & Pricing Plans Routes
 * Public catalog (/plans); authenticated user-scoped /current and /select.
 * Never trusts user_id from query params or request body.
 */
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection } = require('../utils/store');
const { sanitizeString, isValidEnum, sameUserId, createRateLimiter } = require('../utils/security');

const ALLOWED_PLAN_IDS = new Set(['free', 'pro', 'enterprise']);

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many subscription changes. Please wait a moment.'
});

const plans = [
  {
    id: 'free',
    name: 'Free Starter',
    price_monthly: 0,
    price_bdt: '৳0',
    description: 'Perfect for individual landlords with 1-2 rental flats.',
    badge: 'Standard',
    features: [
      'Up to 2 active property listings',
      'Standard search & map visibility',
      'Direct tenant messaging (chat)',
      'Physical visit appointment calendar',
      'Community expense split calculator',
      'Basic listing analytics'
    ],
    is_popular: false
  },
  {
    id: 'pro',
    name: 'Pro Landlord',
    price_monthly: 999,
    price_bdt: '৳999',
    description: 'Most popular for multi-unit apartment owners & mess managers.',
    badge: 'Recommended',
    features: [
      'Up to 10 active property listings',
      '⭐ 3 Featured Homepage & Top Map badges',
      'Priority ranking in total cost search',
      'Digital Tenancy Agreements & PDF export',
      'Automatic DMP Police Form generator',
      'Verified Landlord Trust Badge',
      'Direct phone call inquiries'
    ],
    is_popular: true
  },
  {
    id: 'enterprise',
    name: 'Enterprise Builder',
    price_monthly: 2499,
    price_bdt: '৳2,499',
    description: 'For real estate developers, building syndicates & agencies.',
    badge: 'Agency',
    features: [
      'Unlimited property listings nationwide',
      'Top-tier search & map promotion',
      'Dedicated account manager',
      'Bulk tenant police verification import',
      'Custom branding on lease agreements',
      '24/7 priority customer support'
    ],
    is_popular: false
  }
];

// GET /api/subscriptions/plans - Public pricing catalog
router.get('/plans', (req, res) => {
  res.json({ success: true, data: plans });
});

// GET /api/subscriptions/current - Authenticated user's own subscription only
router.get('/current', requireAuth, (req, res) => {
  try {
    const store = readStore();
    const users = getCollection(store, 'users');
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const user = (isAdmin || req.user.is_demo) ? null : users.find(u => sameUserId(u.id, req.user.id));

    const currentPlanName = (user && user.subscription_plan ? user.subscription_plan : (req.user.subscription_plan || 'free')).toLowerCase();
    const planDetail = plans.find(p => p.id === currentPlanName || p.name.toLowerCase() === currentPlanName) || plans[0];

    res.json({
      success: true,
      data: {
        user_id: req.user.id,
        plan: planDetail,
        status: 'active',
        valid_until: '2027-11-24T00:00:00.000Z'
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading subscription.' });
  }
});

// POST /api/subscriptions/select - Update authenticated user's own plan only
router.post('/select', requireAuth, writeLimiter, (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    if (isAdmin) {
      return res.status(400).json({ success: false, message: 'Admin accounts do not use landlord subscriptions.' });
    }
    if (req.user.is_demo) {
      return res.status(403).json({ success: false, message: 'Isolated demo accounts cannot modify persisted subscriptions.' });
    }

    const planId = sanitizeString(req.body.plan_id, 20).toLowerCase();
    if (!isValidEnum(planId, ALLOWED_PLAN_IDS)) {
      return res.status(400).json({ success: false, message: 'Invalid subscription plan ID.' });
    }

    const selectedPlan = plans.find(p => p.id === planId);
    const store = readStore();
    const users = getCollection(store, 'users');
    const user = users.find(u => sameUserId(u.id, req.user.id));

    if (!user) {
      return res.status(404).json({ success: false, message: 'Account not found.' });
    }

    user.subscription_plan = selectedPlan.name;
    user.plan_updated_at = new Date().toISOString();
    writeStore(store);

    res.json({
      success: true,
      message: `Successfully updated subscription to ${selectedPlan.name}.`,
      data: {
        user_id: user.id,
        plan: selectedPlan,
        status: 'active'
      }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Server error updating subscription.');
  }
});

module.exports = router;
