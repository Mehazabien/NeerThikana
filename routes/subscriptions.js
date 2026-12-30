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
    listing_limit: 2,
    landlord_seats: 1,
    dmp_monthly_limit: 1,
    dmp_label: '1 DMP CIMS printable form / month',
    description: 'For individual landlords listing 1–2 rental flats.',
    badge: 'Standard',
    features: [
      'Up to 2 active property listings',
      '1 landlord account seat',
      '1 DMP CIMS printable form / month',
      'Standard search & map visibility',
      'Direct tenant messaging (chat)',
      'Visit appointment calendar & split calculator'
    ],
    is_popular: false
  },
  {
    id: 'pro',
    name: 'Pro Landlord',
    price_monthly: 999,
    price_bdt: '৳999',
    listing_limit: 10,
    landlord_seats: 3,
    dmp_monthly_limit: null,
    dmp_label: 'Unlimited DMP CIMS printable forms',
    description: 'For multi-unit apartment owners & mess managers.',
    badge: 'Recommended',
    features: [
      'Up to 10 active property listings',
      'Up to 3 landlord account seats',
      'Unlimited DMP CIMS printable forms',
      '3 Featured listing slots (demo promotion)',
      'Digital tenancy agreement templates & PDF print',
      'Priority review queue for listing verification'
    ],
    is_popular: true
  },
  {
    id: 'enterprise',
    name: 'Enterprise Builder',
    price_monthly: 2499,
    price_bdt: '৳2,499',
    listing_limit: null,
    landlord_seats: 10,
    dmp_monthly_limit: null,
    dmp_label: 'Unlimited DMP CIMS printable forms + bulk templates',
    description: 'Everything in Pro, built for agencies & developers.',
    badge: 'Agency',
    features: [
      'Everything included in Pro Landlord',
      'Unlimited property listings nationwide',
      'Up to 10 landlord/team account seats',
      'Unlimited DMP CIMS printable forms + bulk templates',
      'Custom branding on lease agreements (planned)',
      'Dedicated onboarding support'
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
