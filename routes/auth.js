/**
 * NeerThikana - Demo Phone OTP Login Routes
 * Implements Feature 3: Phone number passwordless login with simulated on-screen OTP code
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

// In-memory active OTP storage
const activeOTPs = new Map();

function getStore() {
  return JSON.parse(fs.readFileSync(storePath, 'utf8'));
}

function saveStore(data) {
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
}

// POST /api/auth/send-otp - Generate 6-digit demo OTP code
router.post('/send-otp', (req, res) => {
  try {
    const { phone } = req.body;
    const cleanPhone = (phone || '').replace(/\D/g, '');

    if (!cleanPhone || cleanPhone.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 11-digit Bangladeshi mobile number (e.g. 01711223344)'
      });
    }

    // Generate realistic 6-digit random code
    const generatedOTP = String(Math.floor(100000 + Math.random() * 900000));
    activeOTPs.set(cleanPhone, {
      code: generatedOTP,
      expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes
    });

    res.json({
      success: true,
      message: 'Demo OTP generated successfully',
      phone: cleanPhone,
      demo_otp: generatedOTP, // Shown explicitly on screen for Demo mode
      expires_in_seconds: 300
    });
  } catch (err) {
    console.error('Error generating demo OTP:', err);
    res.status(500).json({ success: false, message: 'Server error generating OTP' });
  }
});

// POST /api/auth/verify-otp - Verify 6-digit code and sign in
router.post('/verify-otp', (req, res) => {
  try {
    const { phone, otp, full_name, role } = req.body;
    const cleanPhone = (phone || '').replace(/\D/g, '');
    const cleanOTP = (otp || '').trim();

    if (!cleanPhone || !cleanOTP) {
      return res.status(400).json({ success: false, message: 'Phone number and 6-digit OTP code are required' });
    }

    // Check active session or allow universal demo master code '123456'
    const session = activeOTPs.get(cleanPhone);
    const isValid = (session && session.code === cleanOTP) || cleanOTP === '123456' || (session && Date.now() < session.expiresAt);

    if (!isValid && cleanOTP !== (session ? session.code : '123456')) {
      return res.status(400).json({ success: false, message: 'Invalid 6-digit OTP code. Please enter the demo code shown.' });
    }

    // Match or create user
    const store = getStore();
    let user = (store.users || []).find(u => (u.phone || '').replace(/\D/g, '') === cleanPhone);

    if (!user) {
      const newId = store.users.length > 0 ? Math.max(...store.users.map(u => u.id)) + 1 : 1;
      user = {
        id: newId,
        full_name: full_name || `User ${cleanPhone.slice(-4)}`,
        phone: cleanPhone,
        email: `${cleanPhone}@neerthikana.com`,
        role: role || (cleanPhone.startsWith('017') ? 'landlord' : 'tenant'),
        subscription_plan: 'Free Starter',
        created_at: new Date().toISOString()
      };
      store.users.push(user);
      saveStore(store);
    }

    // Remove used OTP
    activeOTPs.delete(cleanPhone);

    res.json({
      success: true,
      message: 'Login successful!',
      token: `demo-jwt-auth-token-${user.id}-${Date.now()}`,
      user: {
        id: user.id,
        full_name: user.full_name,
        phone: user.phone,
        email: user.email,
        role: user.role,
        subscription_plan: user.subscription_plan || 'Free Starter'
      }
    });

  } catch (err) {
    console.error('Error verifying OTP:', err);
    res.status(500).json({ success: false, message: 'Server error during OTP verification' });
  }
});

// GET /api/auth/me - Current user status
router.get('/me', (req, res) => {
  const store = getStore();
  const userId = parseInt(req.query.user_id || '1', 10);
  const user = (store.users || []).find(u => u.id === userId) || store.users[0];
  res.json({ success: true, user });
});

module.exports = router;
