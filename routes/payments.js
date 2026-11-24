/**
 * NeerThikana - Demo Payments API Routes
 * Implements Feature 2: Demo Payments Gateway (bKash, Nagad, Visa/Mastercard)
 * Explicitly marked Demo Mode: No real financial accounts or live transactions needed.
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

// POST /api/payments/checkout - Process simulated demo payment
router.post('/checkout', (req, res) => {
  try {
    const {
      property_id,
      package_name,
      amount,
      payment_method, // 'bkash', 'nagad', 'card'
      account_number,
      customer_name,
      customer_phone
    } = req.body;

    const amt = parseFloat(amount || 499);
    const method = (payment_method || 'bkash').toLowerCase();
    const pkgName = package_name || 'Featured Listing Promotion';

    const store = getStore();
    if (!store.payments) store.payments = [];

    const newId = store.payments.length > 0 ? Math.max(...store.payments.map(p => p.id)) + 1 : 1;
    
    // Generate simulated Bangladesh financial TrxID
    const randomHex = Math.random().toString(36).substring(2, 9).toUpperCase();
    const trxPrefix = method === 'bkash' ? 'BKH' : method === 'nagad' ? 'NGD' : 'TXN';
    const trxId = `${trxPrefix}${randomHex}`;

    const paymentRecord = {
      id: newId,
      trx_id: trxId,
      property_id: property_id ? parseInt(property_id, 10) : null,
      package_name: pkgName,
      amount: amt,
      payment_method: method,
      account_number: account_number || (method === 'card' ? '•••• •••• •••• 4242' : '017••••••••'),
      customer_name: customer_name || 'Valued Landlord',
      customer_phone: customer_phone || '01711223344',
      status: 'completed',
      demo_mode: true,
      created_at: new Date().toISOString()
    };

    store.payments.unshift(paymentRecord);

    // If payment was for a specific listing boost, mark the property as featured!
    if (property_id) {
      const prop = store.properties.find(p => p.id === parseInt(property_id, 10));
      if (prop) {
        prop.is_featured = 1;
        prop.promoted_at = new Date().toISOString();
      }
    }

    saveStore(store);

    res.json({
      success: true,
      message: 'Demo payment completed successfully! Listing is now promoted.',
      data: paymentRecord
    });

  } catch (err) {
    console.error('Error processing demo payment:', err);
    res.status(500).json({ success: false, message: 'Server error in demo payment gateway' });
  }
});

// GET /api/payments/history - List demo payment transaction logs
router.get('/history', (req, res) => {
  try {
    const store = getStore();
    res.json({ success: true, data: store.payments || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error loading payments history' });
  }
});

module.exports = router;
