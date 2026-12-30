/**
 * NeerThikana - Demo Payments API Routes
 * - Strict package whitelist (rejects unknown packages with 400; never defaults to 499!)
 * - Demo accounts are read-only (403)
 * - Featured-listing checkout requires a valid owned property_id
 * - Subscription checkout requires landlord role and updates subscription + valid_until
 * - Never stores or requires real mobile-banking PINs
 */
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidEnum,
  maskPhone,
  sameUserId,
  createRateLimiter
} = require('../utils/security');
const { CHECKOUT_PACKAGES, PLANS, computeValidUntil } = require('../utils/planLimits');

const ALLOWED_METHODS = new Set(['bkash', 'nagad', 'card']);

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many checkout requests. Please wait a moment.'
});

router.use(requireAuth);

function isAdminUser(user) {
  return user && user.role === 'admin' && !user.is_demo;
}

function maskAccountNumber(method, raw) {
  if (method === 'card') return '•••• •••• •••• 4242';
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 4) return 'demo-account';
  return `${digits.slice(0, 3)}•••••${digits.slice(-2)}`;
}

// GET /api/payments/packages - Public/auth package catalog from single source of truth
router.get('/packages', (req, res) => {
  res.json({
    success: true,
    data: Array.from(CHECKOUT_PACKAGES.values())
  });
});

// POST /api/payments/checkout - Process simulated demo payment
router.post('/checkout', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const method = sanitizeString(req.body.payment_method, 20).toLowerCase() || 'bkash';
    if (!isValidEnum(method, ALLOWED_METHODS)) {
      return res.status(400).json({ success: false, message: 'Invalid payment method.' });
    }

    const pkgName = sanitizeString(req.body.package_name, 100);
    const pkg = CHECKOUT_PACKAGES.get(pkgName);
    if (!pkg) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or unknown package selected.'
      });
    }

    const admin = isAdminUser(req.user);
    const store = readStore();
    const payments = getCollection(store, 'payments');
    const properties = getCollection(store, 'properties');
    const users = getCollection(store, 'users');

    let propId = null;
    if (pkg.type === 'featured') {
      propId = parsePositiveInt(req.body.property_id);
      if (!propId) {
        return res.status(400).json({
          success: false,
          message: 'Please select a valid property you own to promote.'
        });
      }
      const prop = properties.find(p => Number(p.id) === propId);
      if (!prop) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      if (!admin && !sameUserId(prop.landlord_id, req.user.id)) {
        return res.status(403).json({ success: false, message: 'Forbidden: you can only promote properties you own.' });
      }
      const promotedAt = new Date();
      const featuredUntil = new Date(promotedAt.getTime() + pkg.duration_days * 24 * 60 * 60 * 1000);
      prop.is_featured = 1;
      prop.promoted_at = promotedAt.toISOString();
      prop.featured_until = featuredUntil.toISOString();
    } else if (pkg.type === 'subscription') {
      if (admin) {
        return res.status(400).json({ success: false, message: 'Admin accounts do not use landlord subscriptions.' });
      }
      if (req.user.role !== 'landlord') {
        return res.status(403).json({ success: false, message: 'Only landlord accounts can purchase landlord subscription plans.' });
      }
    }

    const randomCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const trxPrefix = method === 'bkash' ? 'BKH' : method === 'nagad' ? 'NGD' : 'TXN';
    const trxId = `${trxPrefix}${randomCode}`;
    const now = new Date();

    const paymentRecord = {
      id: nextId(payments),
      user_id: admin ? null : req.user.id,
      trx_id: trxId,
      property_id: propId,
      package_name: pkg.label,
      package_type: pkg.type,
      plan_id: pkg.plan_id || null,
      amount: pkg.amount,
      duration_days: pkg.duration_days,
      payment_method: method,
      account_number_masked: maskAccountNumber(method, req.body.account_number),
      customer_name: req.user.full_name || 'Customer',
      customer_phone_masked: maskPhone(req.user.phone),
      status: 'completed',
      demo_mode: true,
      created_at: now.toISOString()
    };

    payments.unshift(paymentRecord);

    let updatedPlan = null;
    if (pkg.type === 'subscription' && pkg.plan_id) {
      const user = users.find(u => sameUserId(u.id, req.user.id));
      const planObj = PLANS.find(p => p.id === pkg.plan_id);
      if (user && planObj) {
        user.subscription_plan = planObj.name;
        user.plan_updated_at = now.toISOString();
        user.plan_valid_until = computeValidUntil(planObj, now);
        // Mark payment immediately consumed so it cannot be reused after downgrade/expiry
        paymentRecord.consumed_at = now.toISOString();
        paymentRecord.consumed_for_plan = planObj.id;
        updatedPlan = { id: planObj.id, name: planObj.name, valid_until: user.plan_valid_until };
      }
    }

    writeStore(store);

    res.json({
      success: true,
      message: 'Demo checkout completed successfully.',
      data: {
        id: paymentRecord.id,
        trx_id: paymentRecord.trx_id,
        property_id: paymentRecord.property_id,
        package_name: paymentRecord.package_name,
        package_type: paymentRecord.package_type,
        plan: updatedPlan,
        amount: paymentRecord.amount,
        payment_method: paymentRecord.payment_method,
        account_number_masked: paymentRecord.account_number_masked,
        status: paymentRecord.status,
        demo_mode: true,
        created_at: paymentRecord.created_at
      }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Server error in demo payment gateway.');
  }
});

// GET /api/payments/history - Only authenticated user's own payment records (admin sees all, masked)
router.get('/history', (req, res) => {
  try {
    const store = readStore();
    const payments = getCollection(store, 'payments');
    const admin = isAdminUser(req.user);
    const scoped = admin ? payments : payments.filter(p => sameUserId(p.user_id, req.user.id));

    const safe = scoped.map(p => ({
      id: Number(p.id),
      trx_id: p.trx_id,
      property_id: p.property_id ? Number(p.property_id) : null,
      package_name: p.package_name || '',
      plan_id: p.plan_id || null,
      amount: Number(p.amount || 0),
      payment_method: p.payment_method || '',
      account_number_masked: p.account_number_masked || maskAccountNumber(p.payment_method, p.account_number),
      status: p.status || 'completed',
      demo_mode: Boolean(p.demo_mode),
      created_at: p.created_at
    }));

    res.json({ success: true, data: safe });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading payment history.' });
  }
});

// GET /api/payments/:id - Single payment record (owner or admin only)
router.get('/:id', (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'Invalid payment ID.' });
    }
    const store = readStore();
    const payment = getCollection(store, 'payments').find(p => Number(p.id) === id);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment record not found.' });
    }
    const admin = isAdminUser(req.user);
    if (!admin && !sameUserId(payment.user_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this payment record.' });
    }
    res.json({
      success: true,
      data: {
        id: Number(payment.id),
        trx_id: payment.trx_id,
        property_id: payment.property_id ? Number(payment.property_id) : null,
        package_name: payment.package_name || '',
        plan_id: payment.plan_id || null,
        amount: Number(payment.amount || 0),
        payment_method: payment.payment_method || '',
        account_number_masked: payment.account_number_masked || maskAccountNumber(payment.payment_method, payment.account_number),
        status: payment.status || 'completed',
        demo_mode: Boolean(payment.demo_mode),
        created_at: payment.created_at
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading payment record.' });
  }
});

module.exports = router;
