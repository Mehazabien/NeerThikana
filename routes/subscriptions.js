/**
 * NeerThikana - Landlord Subscriptions & Pricing Plans Routes
 * Implements Feature 4: Landlord Membership Plans (Free Starter, Pro Landlord, Enterprise)
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

function getStore() {
  return JSON.parse(fs.readFileSync(storePath, 'utf8'));
}

function saveStore(data) {
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
}

// Available membership tiers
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

// GET /api/subscriptions/plans - List all plans
router.get('/plans', (req, res) => {
  res.json({ success: true, data: plans });
});

// GET /api/subscriptions/current - Get current plan for landlord
router.get('/current', (req, res) => {
  try {
    const userId = parseInt(req.query.user_id || '1', 10);
    const store = getStore();
    const user = (store.users || []).find(u => u.id === userId);

    const currentPlanId = user && user.subscription_plan ? user.subscription_plan.toLowerCase() : 'free';
    const planDetail = plans.find(p => p.id === currentPlanId || p.name.toLowerCase() === currentPlanId) || plans[0];

    res.json({
      success: true,
      data: {
        user_id: userId,
        plan: planDetail,
        status: 'active',
        valid_until: '2027-11-24T00:00:00.000Z'
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error loading subscription' });
  }
});

// POST /api/subscriptions/select - Change / Upgrade plan
router.post('/select', (req, res) => {
  try {
    const { user_id, plan_id } = req.body;
    const userId = parseInt(user_id || '1', 10);
    const selectedPlan = plans.find(p => p.id === plan_id) || plans[0];

    const store = getStore();
    const user = (store.users || []).find(u => u.id === userId);

    if (user) {
      user.subscription_plan = selectedPlan.name;
      user.plan_updated_at = new Date().toISOString();
      saveStore(store);
    }

    res.json({
      success: true,
      message: `Successfully updated subscription to ${selectedPlan.name}!`,
      data: {
        user_id: userId,
        plan: selectedPlan,
        status: 'active'
      }
    });
  } catch (err) {
    console.error('Error selecting plan:', err);
    res.status(500).json({ success: false, message: 'Server error updating plan' });
  }
});

module.exports = router;
