/**
 * NeerThikana - Authentication & Session Routes
 * - Signed, expiring httpOnly SameSite cookie sessions (nt_session)
 * - Real SMS OTP when SMS provider env vars are configured (random, hashed, 5-min expiry, one-time use, attempt cap, cooldown, rate limit)
 * - Isolated Demo Tenant & Demo Landlord accounts when SMS is unconfigured (never admin, never real user records)
 * - Env-configured Admin login with scrypt-hashed password (never hardcoded)
 */
const express = require('express');
const router = express.Router();
const {
  signSessionToken,
  setSessionCookie,
  clearSessionCookie,
  generateCsrfToken,
  setCsrfCookie,
  verifyPassword,
  generateNumericOtp,
  hashOtp,
  timingSafeEqualStr,
  normalizePhone,
  isValidBdPhone,
  isValidEmail,
  sanitizeString,
  whitelistUser,
  createRateLimiter
} = require('../utils/security');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const { isSmsConfigured, sendSmsOtp } = require('../utils/smsProvider');
const {
  getVirtualDemoUser,
  getAdminEnvConfig
} = require('../middleware/auth');

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes max
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_MAX_ATTEMPTS = 5;

function isDemoAccountsEnabled() {
  return process.env.ENABLE_DEMO_ACCOUNTS !== 'false';
}

// Rate limiters
const otpSendIpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many verification code requests. Please try again later.'
});

const otpSendPhoneLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyFn: (req) => `otp-phone:${normalizePhone((req.body && req.body.phone) || '')}`,
  message: 'Too many verification code requests for this number. Please try again later.'
});

const otpVerifyLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many verification attempts. Please try again later.'
});

const adminLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.'
});

const demoLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Too many demo login attempts. Please try again later.'
});

// Demo Tenant & Demo Landlord are stateless virtual identities (no store writes).

function issueSession(res, req, user) {
  const token = signSessionToken({
    sub: user.id,
    role: user.role,
    is_demo: Boolean(user.is_demo)
  });
  setSessionCookie(res, req, token);
  const csrfToken = generateCsrfToken();
  setCsrfCookie(res, req, csrfToken);
  return csrfToken;
}

// GET /api/auth/csrf - Issue/refresh CSRF token cookie for clients
router.get('/csrf', (req, res) => {
  const csrfToken = req.csrfToken || generateCsrfToken();
  setCsrfCookie(res, req, csrfToken);
  res.json({ success: true, csrf_token: csrfToken });
});

// GET /api/auth/me - Current authenticated user derived ONLY from verified session cookie
router.get('/me', (req, res) => {
  const capabilities = {
    sms_otp_enabled: isSmsConfigured(),
    demo_accounts_enabled: isDemoAccountsEnabled(),
    admin_login_configured: getAdminEnvConfig() !== null
  };

  if (!req.user) {
    return res.json({
      success: true,
      authenticated: false,
      user: null,
      capabilities
    });
  }

  return res.json({
    success: true,
    authenticated: true,
    user: whitelistUser(req.user, { includeContact: true, includePlan: true }),
    capabilities
  });
});

// POST /api/auth/send-otp - Real SMS OTP only (disabled unless SMS provider env vars are configured)
router.post('/send-otp', otpSendIpLimiter, otpSendPhoneLimiter, async (req, res) => {
  try {
    if (!isSmsConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'SMS OTP login is disabled because no SMS provider is configured. Please use the isolated Demo Tenant or Demo Landlord accounts.'
      });
    }

    const rawPhone = (req.body && req.body.phone) || '';
    const cleanPhone = normalizePhone(rawPhone);
    if (!isValidBdPhone(cleanPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 11-digit Bangladeshi mobile number.'
      });
    }

    const store = readStore();
    const challenges = getCollection(store, 'otp_challenges');
    const now = Date.now();

    // Clean expired challenges
    const active = challenges.filter(c => c && c.expires_at > now);
    const existing = active.find(c => c.phone === cleanPhone);

    if (existing && (now - existing.last_sent_at) < OTP_RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - existing.last_sent_at)) / 1000);
      return res.status(429).json({
        success: false,
        message: `Please wait ${waitSec} seconds before requesting another verification code.`
      });
    }

    // Generate cryptographically random 6-digit OTP and store only HMAC hash
    const code = generateNumericOtp(6);
    const codeHash = hashOtp(cleanPhone, code);

    const updated = active.filter(c => c.phone !== cleanPhone);
    updated.push({
      phone: cleanPhone,
      code_hash: codeHash,
      attempts: 0,
      last_sent_at: now,
      expires_at: now + OTP_TTL_MS
    });

    store.otp_challenges = updated;
    writeStore(store);

    // Send via real SMS provider (never log or return the code)
    try {
      await sendSmsOtp(cleanPhone, code);
    } catch {
      // Remove challenge if delivery failed
      const rollbackStore = readStore();
      rollbackStore.otp_challenges = getCollection(rollbackStore, 'otp_challenges').filter(c => c.phone !== cleanPhone);
      writeStore(rollbackStore);
      return res.status(502).json({
        success: false,
        message: 'Unable to send verification code right now. Please try again later.'
      });
    }

    return res.json({
      success: true,
      message: 'If the number is eligible, a verification code has been sent via SMS.',
      expires_in_seconds: Math.floor(OTP_TTL_MS / 1000)
    });
  } catch (err) {
    return handleWriteError(res, err, 'Unable to process verification request.');
  }
});

// POST /api/auth/verify-otp - Verify real SMS OTP (hashed, timing-safe, one-time use, attempt cap)
router.post('/verify-otp', otpVerifyLimiter, (req, res) => {
  try {
    if (!isSmsConfigured()) {
      return res.status(503).json({
        success: false,
        message: 'SMS OTP login is disabled because no SMS provider is configured.'
      });
    }

    const cleanPhone = normalizePhone((req.body && req.body.phone) || '');
    const cleanOtp = sanitizeString((req.body && req.body.otp) || '', 12).replace(/\D/g, '');

    if (!isValidBdPhone(cleanPhone) || !/^\d{6}$/.test(cleanOtp)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid phone number or verification code.'
      });
    }

    const store = readStore();
    const challenges = getCollection(store, 'otp_challenges');
    const now = Date.now();
    const idx = challenges.findIndex(c => c && c.phone === cleanPhone);

    if (idx === -1) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code.'
      });
    }

    const challenge = challenges[idx];
    if (now > challenge.expires_at) {
      challenges.splice(idx, 1);
      writeStore(store);
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code.'
      });
    }

    if ((challenge.attempts || 0) >= OTP_MAX_ATTEMPTS) {
      challenges.splice(idx, 1);
      writeStore(store);
      return res.status(429).json({
        success: false,
        message: 'Maximum verification attempts exceeded. Please request a new code.'
      });
    }

    const candidateHash = hashOtp(cleanPhone, cleanOtp);
    const isMatch = timingSafeEqualStr(candidateHash, challenge.code_hash || '');

    if (!isMatch) {
      challenge.attempts = (challenge.attempts || 0) + 1;
      if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
        challenges.splice(idx, 1);
      }
      writeStore(store);
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code.'
      });
    }

    // One-time use: remove challenge immediately
    challenges.splice(idx, 1);

    const users = getCollection(store, 'users');
    let user = users.find(u => normalizePhone(u.phone || '') === cleanPhone && !u.is_demo);

    // Block OTP login into admin accounts
    if (user && user.role === 'admin') {
      writeStore(store);
      return res.status(403).json({
        success: false,
        message: 'Please use administrator sign-in for this account.'
      });
    }

    if (!user) {
      // Allow explicit tenant or landlord choice ONLY on initial signup (never admin; never modifies existing accounts)
      const requestedType = sanitizeString((req.body && req.body.account_type) || 'tenant', 20).toLowerCase();
      const assignedRole = requestedType === 'landlord' ? 'landlord' : 'tenant';
      user = {
        id: nextId(users),
        full_name: `User ${cleanPhone.slice(-4)}`,
        phone: cleanPhone,
        email: '',
        role: assignedRole,
        is_demo: false,
        subscription_plan: 'Free Starter',
        created_at: new Date().toISOString()
      };
      users.push(user);
    }

    writeStore(store);

    issueSession(res, req, user);

    return res.json({
      success: true,
      message: 'Signed in successfully.',
      user: whitelistUser(user, { includeContact: true, includePlan: true })
    });
  } catch (err) {
    return handleWriteError(res, err, 'Unable to verify code right now.');
  }
});

// POST /api/auth/demo-login - Stateless virtual Demo Tenant or Demo Landlord session (NEVER writes to store.json, NEVER admin)
router.post('/demo-login', demoLoginLimiter, (req, res) => {
  try {
    if (!isDemoAccountsEnabled()) {
      return res.status(403).json({
        success: false,
        message: 'Demo accounts are disabled on this server.'
      });
    }

    const accountType = sanitizeString((req.body && req.body.account) || '', 20).toLowerCase();
    const user = getVirtualDemoUser(accountType);
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Only isolated demo tenant or demo landlord accounts are available.'
      });
    }

    issueSession(res, req, user);

    return res.json({
      success: true,
      message: `Signed in to isolated ${user.full_name}.`,
      user: whitelistUser(user, { includeContact: true, includePlan: true })
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Unable to sign in right now.'
    });
  }
});

// POST /api/auth/admin-login - Environment-configured Admin login (scrypt hashed password)
router.post('/admin-login', adminLoginLimiter, (req, res) => {
  try {
    const adminCfg = getAdminEnvConfig();
    if (!adminCfg) {
      return res.status(503).json({
        success: false,
        message: 'Administrator sign-in is not configured on this server.'
      });
    }

    const email = sanitizeString((req.body && req.body.email) || '', 120).toLowerCase();
    const password = typeof (req.body && req.body.password) === 'string' ? req.body.password : '';

    if (!isValidEmail(email) || password.length < 1 || password.length > 200) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const emailMatches = timingSafeEqualStr(email, adminCfg.email);
    const passwordMatches = verifyPassword(password, adminCfg.passwordHash);

    if (!emailMatches || !passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.'
      });
    }

    const adminUser = {
      id: 'env-admin',
      full_name: adminCfg.name,
      email: adminCfg.email,
      phone: '',
      role: 'admin',
      is_demo: false,
      subscription_plan: 'Admin'
    };

    issueSession(res, req, adminUser);

    return res.json({
      success: true,
      message: 'Signed in successfully.',
      user: whitelistUser(adminUser, { includeContact: true, includePlan: true })
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Unable to sign in right now.'
    });
  }
});

// POST /api/auth/logout - Clear session cookie and rotate CSRF cookie
router.post('/logout', (req, res) => {
  clearSessionCookie(res, req);
  setCsrfCookie(res, req, generateCsrfToken());
  return res.json({
    success: true,
    message: 'Signed out successfully.'
  });
});

module.exports = router;
