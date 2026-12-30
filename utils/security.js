/**
 * NeerThikana - Core Security Utilities
 * Password hashing (scrypt), signed expiring session tokens (HMAC-SHA256),
 * CSRF tokens, OTP hashing, strict input validation, URL validation, masking,
 * field whitelisting, and in-memory rate limiting.
 */
const crypto = require('crypto');

const SESSION_COOKIE_NAME = 'nt_session';
const CSRF_COOKIE_NAME = 'nt_csrf';
const SESSION_TTL_SECONDS = parseInt(process.env.SESSION_TTL_SECONDS || String(8 * 60 * 60), 10); // 8 hours
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Resolve session secret from environment; in non-production, generate an
// ephemeral cryptographically random secret per process (never hardcoded).
let _ephemeralSecret = null;
function getSessionSecret() {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 32) {
    return envSecret;
  }
  if (IS_PRODUCTION) {
    throw new Error('FATAL: SESSION_SECRET env variable (>= 32 chars) is required in production.');
  }
  if (!_ephemeralSecret) {
    _ephemeralSecret = crypto.randomBytes(48).toString('hex');
    console.warn('[SECURITY] SESSION_SECRET not configured (or <32 chars). Using ephemeral dev secret; sessions reset on restart.');
  }
  return _ephemeralSecret;
}

// ============================================================================
// Password Hashing (scrypt + random salt + timingSafeEqual)
// ============================================================================
function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Password must be a string of at least 8 characters');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derivedBuf = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    if (derivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, expectedBuf);
  } catch {
    return false;
  }
}

// ============================================================================
// Base64URL + HMAC-SHA256 Signed Session Token (JWT-compatible HS256 format)
// ============================================================================
function base64urlEncode(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
  return buf.toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64urlDecode(str) {
  let b64 = String(str).replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  return Buffer.from(b64, 'base64').toString('utf8');
}

function signSessionToken(payload) {
  const secret = getSessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const header = base64urlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const fullPayload = {
    sub: payload.sub,
    role: payload.role,
    is_demo: Boolean(payload.is_demo),
    sid: crypto.randomBytes(16).toString('hex'),
    iat: now,
    exp: now + (payload.ttlSeconds || SESSION_TTL_SECONDS)
  };
  const body = base64urlEncode(JSON.stringify(fullPayload));
  const data = `${header}.${body}`;
  const sig = base64urlEncode(crypto.createHmac('sha256', secret).update(data).digest());
  return `${data}.${sig}`;
}

function verifySessionToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, bodyB64, sigB64] = parts;
  if (!headerB64 || !bodyB64 || !sigB64) return null;

  try {
    const header = JSON.parse(base64urlDecode(headerB64));
    if (!header || header.alg !== 'HS256') return null;

    const secret = getSessionSecret();
    const data = `${headerB64}.${bodyB64}`;
    const expectedSig = base64urlEncode(crypto.createHmac('sha256', secret).update(data).digest());
    const sigBuf = Buffer.from(sigB64, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const payload = JSON.parse(base64urlDecode(bodyB64));
    const now = Math.floor(Date.now() / 1000);
    if (!payload || typeof payload.exp !== 'number' || payload.exp <= now) {
      return null;
    }
    if (typeof payload.iat !== 'number' || payload.iat > now + 60) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// ============================================================================
// Cookie Parsing & Safe Formatting
// ============================================================================
function parseCookies(cookieHeader) {
  const cookies = Object.create(null);
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function buildCookieString(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path || '/'}`);
  if (options.httpOnly) parts.push('HttpOnly');
  parts.push(`SameSite=${options.sameSite || 'Lax'}`);
  if (options.secure) parts.push('Secure');
  if (typeof options.maxAge === 'number') {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  }
  return parts.join('; ');
}

function isRequestSecure(req) {
  return IS_PRODUCTION || Boolean(req && req.secure);
}

function setSessionCookie(res, req, token, ttlSeconds = SESSION_TTL_SECONDS) {
  res.append('Set-Cookie', buildCookieString(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isRequestSecure(req),
    maxAge: ttlSeconds,
    path: '/'
  }));
}

function clearSessionCookie(res, req) {
  res.append('Set-Cookie', buildCookieString(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'Lax',
    secure: isRequestSecure(req),
    maxAge: 0,
    path: '/'
  }));
}

function generateCsrfToken() {
  return crypto.randomBytes(24).toString('hex');
}

function setCsrfCookie(res, req, token) {
  res.append('Set-Cookie', buildCookieString(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'Lax',
    secure: isRequestSecure(req),
    maxAge: SESSION_TTL_SECONDS,
    path: '/'
  }));
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ============================================================================
// Cryptographic OTP Helpers
// ============================================================================
function generateNumericOtp(digits = 6) {
  const min = Math.pow(10, digits - 1);
  const max = Math.pow(10, digits);
  return String(crypto.randomInt(min, max));
}

function hashOtp(phone, code) {
  return crypto.createHmac('sha256', getSessionSecret())
    .update(`${phone}:${code}`)
    .digest('hex');
}

// ============================================================================
// Safe Input & URL Validation
// ============================================================================
function sanitizeString(value, maxLen = 500) {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function parsePositiveInt(value) {
  if (value === undefined || value === null || value === '') return null;
  const str = String(value).trim();
  if (!/^\d+$/.test(str)) return null;
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num <= 0) return null;
  return num;
}

function parseNumberInRange(value, min, max, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return fallback;
  return num;
}

function parseIntInRange(value, min, max, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  const str = String(value).trim();
  if (!/^-?\d+$/.test(str)) return fallback;
  const num = parseInt(str, 10);
  if (!Number.isSafeInteger(num) || num < min || num > max) return fallback;
  return num;
}

function isValidEnum(value, allowedSet) {
  return typeof value === 'string' && allowedSet.has(value);
}

function isValidDateString(value) {
  if (typeof value !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function normalizePhone(phone) {
  if (typeof phone !== 'string') return '';
  return phone.replace(/\D/g, '');
}

function isValidBdPhone(phone) {
  const clean = normalizePhone(phone);
  return /^01[3-9]\d{8}$/.test(clean) || /^8801[3-9]\d{8}$/.test(clean);
}

function isValidEmail(email) {
  if (typeof email !== 'string') return false;
  const clean = email.trim();
  return clean.length >= 5 && clean.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

function isSafeHttpUrl(url, allowRelative = false) {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return false;
  if (allowRelative && trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function safeImageUrl(url, fallback = 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80') {
  return isSafeHttpUrl(url, true) ? url.trim() : fallback;
}

function safeRedirectPath(target, fallback = '/search') {
  if (typeof target !== 'string') return fallback;
  const t = target.trim();
  if (!t.startsWith('/') || t.startsWith('//') || t.includes('\\') || /[\x00-\x1f]/.test(t)) {
    return fallback;
  }
  return t;
}

// ============================================================================
// Data Masking & Whitelisting
// ============================================================================
function maskPhone(phone) {
  const s = String(phone || '').replace(/\D/g, '');
  if (s.length < 7) return s ? '•••••••' : '';
  return `${s.slice(0, 3)}•••••${s.slice(-3)}`;
}

function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (!local || !domain) return '';
  const visible = local.length <= 2 ? local[0] : local.slice(0, 2);
  return `${visible}•••@${domain}`;
}

function maskNid(nid) {
  const s = String(nid || '').replace(/\D/g, '');
  if (s.length < 6) return s ? '••••••' : '';
  return `${'•'.repeat(Math.max(4, s.length - 4))}${s.slice(-4)}`;
}

function whitelistUser(user, options = {}) {
  if (!user || typeof user !== 'object') return null;
  const { includeContact = false, includePlan = true } = options;
  const safe = {
    id: user.id,
    full_name: user.full_name || 'User',
    role: user.role === 'admin' ? 'admin' : (user.role === 'landlord' ? 'landlord' : 'tenant'),
    is_demo: Boolean(user.is_demo)
  };
  if (includeContact) {
    safe.phone = user.phone || '';
    safe.email = user.email || '';
  } else {
    safe.phone_masked = maskPhone(user.phone);
    safe.email_masked = maskEmail(user.email);
  }
  if (includePlan) {
    safe.subscription_plan = user.subscription_plan || 'Free Starter';
  }
  if (user.created_at) {
    safe.created_at = user.created_at;
  }
  return safe;
}

function sameUserId(a, b) {
  if (a === undefined || a === null || a === '' || a === 0 || a === '0') return false;
  if (b === undefined || b === null || b === '' || b === 0 || b === '0') return false;
  return String(a) === String(b);
}

function normalizeOwnerId(id) {
  if (id === undefined || id === null || id === '') return null;
  if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) return id;
  const s = String(id).trim();
  if (/^[1-9]\d*$/.test(s)) return Number(s);
  if (s === 'demo-tenant' || s === 'demo-landlord' || s === 'env-admin') return s;
  return null;
}

function getVerificationState(property) {
  const identityVerified = property && property.identity_verified === true;
  const documentVerified = property && property.document_verified === true;
  const propertyVerified = property && property.property_verified === true;
  const allApproved = identityVerified && documentVerified && propertyVerified;
  const exactLocation = property && property.exact_location_verified === true;

  return {
    status: allApproved ? 'verified' : 'pending',
    identity_verified: identityVerified,
    document_verified: documentVerified,
    property_verified: propertyVerified,
    location_precision: exactLocation ? 'exact' : 'approximate',
    label: allApproved ? 'Verified Listing' : 'Verification pending',
    location_label: exactLocation ? 'Exact location confirmed' : 'Approximate location'
  };
}

function roundApproxCoord(val) {
  if (val === undefined || val === null || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100) / 100;
}

function maskAreaAddress(address, thana, district) {
  const parts = [];
  if (thana) parts.push(String(thana).trim());
  if (district && String(district).trim().toLowerCase() !== String(thana || '').trim().toLowerCase()) {
    parts.push(String(district).trim());
  }
  return parts.length > 0 ? `${parts.join(', ')} (approx. area)` : 'Approximate area';
}

function isValidNid(nid) {
  const clean = String(nid || '').replace(/\D/g, '');
  return clean.length === 10 || clean.length === 13 || clean.length === 17;
}

function whitelistPropertyPublic(p, options = {}) {
  if (!p || typeof p !== 'object') return null;
  const { includeLandlordPhone = false, includeExactLocation = false } = options;
  const rawLat = p.latitude !== undefined && p.latitude !== null ? Number(p.latitude) : null;
  const rawLng = p.longitude !== undefined && p.longitude !== null ? Number(p.longitude) : null;
  const lat = includeExactLocation ? rawLat : roundApproxCoord(rawLat);
  const lng = includeExactLocation ? rawLng : roundApproxCoord(rawLng);
  const out = {
    id: Number(p.id),
    landlord_id: normalizeOwnerId(p.landlord_id),
    district: p.district || 'Dhaka',
    title: p.title || '',
    description: p.description || '',
    category: p.category || 'family',
    thana: p.thana || '',
    area_address: includeExactLocation ? (p.area_address || '') : maskAreaAddress(p.area_address, p.thana, p.district),
    size_sqft: Number(p.size_sqft || 0),
    bedrooms: Number(p.bedrooms || 0),
    bathrooms: Number(p.bathrooms || 0),
    balconies: Number(p.balconies || 0),
    floor_number: Number(p.floor_number || 0),
    total_floors: Number(p.total_floors || 0),
    has_lift: Number(p.has_lift ? 1 : 0),
    gas_type: p.gas_type || 'titas_line',
    water_supply: p.water_supply || 'wasa_24_7',
    electricity_type: p.electricity_type || 'prepaid',
    generator_backup: p.generator_backup || 'partial',
    bachelor_allowed: Number(p.bachelor_allowed ? 1 : 0),
    status: p.status || 'available',
    available_from: p.available_from || null,
    is_featured: Number(p.is_featured ? 1 : 0),
    featured_until: Number(p.is_featured) ? (p.featured_until || null) : null,
    latitude: lat,
    longitude: lng,
    exact_location_hidden: !includeExactLocation,
    base_rent: Number(p.base_rent || 0),
    service_charge: Number(p.service_charge || 0),
    est_gas_bill: Number(p.est_gas_bill || 0),
    est_water_bill: Number(p.est_water_bill || 0),
    est_electricity_bill: Number(p.est_electricity_bill || 0),
    advance_deposit_months: Number(p.advance_deposit_months || 2),
    total_monthly_cost: Number(p.total_monthly_cost || 0),
    cover_image: safeImageUrl(p.cover_image),
    created_at: p.created_at || null,
    reality_score: p.reality_score !== undefined ? p.reality_score : null,
    reality_breakdown: p.reality_breakdown !== undefined ? p.reality_breakdown : null,
    overall_rating: p.overall_rating !== undefined ? p.overall_rating : null,
    review_count: Number(p.review_count || 0),
    sample_review_count: Number(p.sample_review_count || 0),
    verified_review_count: Number(p.verified_review_count || 0),
    verification: getVerificationState(p)
  };
  if (p.landlord_name !== undefined) {
    out.landlord_name = p.landlord_name || 'Property Owner';
  }
  if (p.landlord_phone !== undefined) {
    if (includeLandlordPhone) {
      out.landlord_phone = p.landlord_phone || '';
    } else {
      out.landlord_phone_masked = maskPhone(p.landlord_phone);
    }
  }
  return out;
}

// ============================================================================
// In-Memory Rate Limiter Middleware Factory
// ============================================================================
function createRateLimiter({ windowMs = 60 * 1000, max = 30, keyFn = null, message = 'Too many requests. Please try again later.' } = {}) {
  const buckets = new Map();

  // Periodic cleanup to avoid unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of buckets.entries()) {
      if (now >= entry.resetAt) {
        buckets.delete(k);
      }
    }
  }, Math.max(windowMs, 60 * 1000));
  if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();

  return function rateLimitMiddleware(req, res, next) {
    const now = Date.now();
    const rawKey = typeof keyFn === 'function' ? keyFn(req) : (req.ip || req.socket?.remoteAddress || 'unknown');
    const key = String(rawKey || 'unknown');

    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        message
      });
    }
    return next();
  };
}

module.exports = {
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  IS_PRODUCTION,
  getSessionSecret,
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
  parseCookies,
  buildCookieString,
  setSessionCookie,
  clearSessionCookie,
  generateCsrfToken,
  setCsrfCookie,
  timingSafeEqualStr,
  generateNumericOtp,
  hashOtp,
  sanitizeString,
  parsePositiveInt,
  parseNumberInRange,
  parseIntInRange,
  isValidEnum,
  isValidDateString,
  normalizePhone,
  isValidBdPhone,
  isValidEmail,
  isSafeHttpUrl,
  safeImageUrl,
  safeRedirectPath,
  maskPhone,
  maskEmail,
  maskNid,
  whitelistUser,
  whitelistPropertyPublic,
  maskAreaAddress,
  isValidNid,
  roundApproxCoord,
  getVerificationState,
  sameUserId,
  normalizeOwnerId,
  createRateLimiter
};
