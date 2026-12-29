/**
 * NeerThikana - Demo Payments API Routes
 * Strictly authenticated; ownership required to promote a property.
 * Never returns full payment account numbers or other users' payment logs.
 */
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidEnum,
  maskPhone,
  createRateLimiter
} = require('../utils/security');

const ALLOWED_METHODS = new Set(['bkash', 'nagad', 'card']);
const PACKAGE_PRICES = new Map([
  ['Featured Listing Badge (14 Days)', 499],
  ['Featured Listing Promotion', 499],
  ['Featured Listing Promotion (14 Days)', 499],
  ['Homepage Banner Spotlight (30 Days)', 999],
  ['Pro Landlord Plan (Monthly)', 999],
  ['Enterprise Builder Plan (Monthly)', 2499]
]);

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
  if (digits.length < 4) return '01•••••••••';
  return `${digits.slice(0, 3)}•••••${digits.slice(-2)}`;
}

// POST /api/payments/checkout - Process simulated demo payment (owner of property or admin)
router.post('/checkout', writeLimiter, (req, res) => {
  try {
    const method = sanitizeString(req.body.payment_method, 20).toLowerCase() || 'bkash';
    if (!isValidEnum(method, ALLOWED_METHODS)) {
      return res.status(400).json({ success: false, message: 'Invalid payment method.' });
    }

    const pkgName = sanitizeString(req.body.package_name, 100) || 'Featured Listing Promotion';
    // Derive price server-side from whitelist rather than trusting client-supplied amount
    const amt = PACKAGE_PRICES.get(pkgName) || 499;

    const rawPropId = req.body.property_id;
    const propId = rawPropId ? parsePositiveInt(rawPropId) : null;
    if (rawPropId && !propId) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const store = readStore();
    const payments = getCollection(store, 'payments');
    const properties = getCollection(store, 'properties');

    const admin = isAdminUser(req.user);
    if (propId) {
      const prop = properties.find(p => Number(p.id) === propId);
      if (!prop) {
        return res.status(404).json({ success: false, message: 'Property not found.' });
      }
      if (!admin && Number(prop.landlord_id) !== Number(req.user.id)) {
        return res.status(403).json({ success: false, message: 'Forbidden: you can only promote properties you own.' });
      }
      prop.is_featured = 1;
      prop.promoted_at = new Date().toISOString();
    }

    const randomCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const trxPrefix = method === 'bkash' ? 'BKH' : method === 'nagad' ? 'NGD' : 'TXN';
    const trxId = `${trxPrefix}${randomCode}`;

    const paymentRecord = {
      id: nextId(payments),
      user_id: admin ? null : Number(req.user.id),
      trx_id: trxId,
      property_id: propId,
      package_name: pkgName,
      amount: amt,
      payment_method: method,
      account_number_masked: maskAccountNumber(method, req.body.account_number),
      customer_name: req.user.full_name || 'Customer',
      customer_phone_masked: maskPhone(req.user.phone),
      status: 'completed',
      demo_mode: true,
      created_at: new Date().toISOString()
    };

    payments.unshift(paymentRecord);
    writeStore(store);

    res.json({
      success: true,
      message: 'Demo payment completed successfully.',
      data: {
        id: paymentRecord.id,
        trx_id: paymentRecord.trx_id,
        property_id: paymentRecord.property_id,
        package_name: paymentRecord.package_name,
        amount: paymentRecord.amount,
        payment_method: paymentRecord.payment_method,
        account_number_masked: paymentRecord.account_number_masked,
        status: paymentRecord.status,
        demo_mode: true,
        created_at: paymentRecord.created_at
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error in demo payment gateway.' });
  }
});

// GET /api/payments/history - Only authenticated user's own payment records (admin sees all, masked)
router.get('/history', (req, res) => {
  try {
    const store = readStore();
    const payments = getCollection(store, 'payments');
    const admin = isAdminUser(req.user);
    const uid = admin ? null : Number(req.user.id);

    const scoped = admin
      ? payments
      : payments.filter(p => Number(p.user_id) === uid);

    const safe = scoped.map(p => ({
      id: Number(p.id),
      trx_id: p.trx_id,
      property_id: p.property_id ? Number(p.property_id) : null,
      package_name: p.package_name || '',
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
    if (!admin && Number(payment.user_id) !== Number(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this payment record.' });
    }
    res.json({
      success: true,
      data: {
        id: Number(payment.id),
        trx_id: payment.trx_id,
        property_id: payment.property_id ? Number(payment.property_id) : null,
        package_name: payment.package_name || '',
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
