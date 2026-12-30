/**
 * NeerThikana - Server-Side Authentication, Authorization & CSRF Middleware
 * Never trusts role or user ID from localStorage, request body, or query params.
 */
const {
  SESSION_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  verifySessionToken,
  parseCookies,
  generateCsrfToken,
  setCsrfCookie,
  clearSessionCookie,
  timingSafeEqualStr
} = require('../utils/security');
const { readStore, getCollection } = require('../utils/store');

const DEMO_TENANT_ID = 'demo-tenant';
const DEMO_LANDLORD_ID = 'demo-landlord';
const DEMO_TENANT_EMAIL = 'demo.tenant@neerthikana.local';
const DEMO_LANDLORD_EMAIL = 'demo.landlord@neerthikana.local';

function getVirtualDemoUser(kind) {
  if (kind === 'tenant') {
    return {
      id: DEMO_TENANT_ID,
      full_name: 'Demo Tenant (Isolated)',
      email: DEMO_TENANT_EMAIL,
      phone: '',
      role: 'tenant',
      is_demo: true,
      subscription_plan: 'Free Starter'
    };
  }
  if (kind === 'landlord') {
    return {
      id: DEMO_LANDLORD_ID,
      full_name: 'Demo Landlord (Isolated)',
      email: DEMO_LANDLORD_EMAIL,
      phone: '',
      role: 'landlord',
      is_demo: true,
      subscription_plan: 'Free Starter'
    };
  }
  return null;
}

function getAdminEnvConfig() {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const passwordHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
  const name = (process.env.ADMIN_NAME || 'Administrator').trim();
  if (!email || !passwordHash || !passwordHash.startsWith('scrypt$')) {
    return null;
  }
  return { email, passwordHash, name };
}

function resolveUserFromPayload(payload) {
  if (!payload || !payload.sub) return null;

  // Virtual isolated demo identities (never touch data/store.json; never admin)
  if (payload.sub === DEMO_TENANT_ID && payload.role === 'tenant' && payload.is_demo === true) {
    if (process.env.ENABLE_DEMO_ACCOUNTS === 'false') return null;
    return getVirtualDemoUser('tenant');
  }
  if (payload.sub === DEMO_LANDLORD_ID && payload.role === 'landlord' && payload.is_demo === true) {
    if (process.env.ENABLE_DEMO_ACCOUNTS === 'false') return null;
    return getVirtualDemoUser('landlord');
  }

  // Env-configured admin identity (never stored as a plain password in repo)
  if (payload.sub === 'env-admin' && payload.role === 'admin' && !payload.is_demo) {
    const adminCfg = getAdminEnvConfig();
    if (!adminCfg) return null;
    return {
      id: 'env-admin',
      full_name: adminCfg.name,
      email: adminCfg.email,
      phone: '',
      role: 'admin',
      is_demo: false,
      subscription_plan: 'Admin'
    };
  }

  // Database/store user lookup
  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) return null;

  try {
    const store = readStore();
    const users = getCollection(store, 'users');
    const user = users.find(u => Number(u.id) === userId);
    if (!user) return null;

    // Never allow a demo-flagged token to elevate to admin
    const isDemo = Boolean(user.is_demo || payload.is_demo);
    const role = user.role === 'admin' && !isDemo ? 'admin'
      : (user.role === 'landlord' ? 'landlord' : 'tenant');

    // Refuse store-based admin login unless explicitly matching env admin email
    if (role === 'admin') {
      const adminCfg = getAdminEnvConfig();
      if (!adminCfg || (user.email || '').toLowerCase() !== adminCfg.email) {
        return null;
      }
    }

    return {
      id: Number(user.id),
      full_name: user.full_name || 'User',
      email: user.email || '',
      phone: user.phone || '',
      role,
      is_demo: isDemo,
      subscription_plan: user.subscription_plan || 'Free Starter'
    };
  } catch {
    return null;
  }
}

function attachSession(req, res, next) {
  const cookies = parseCookies(req.headers.cookie || '');
  req.cookies = cookies;
  req.user = null;

  // Ensure CSRF cookie exists for browser sessions
  if (!cookies[CSRF_COOKIE_NAME]) {
    const csrf = generateCsrfToken();
    req.csrfToken = csrf;
    if (req.method === 'GET' || req.method === 'HEAD') {
      setCsrfCookie(res, req, csrf);
    }
  } else {
    req.csrfToken = cookies[CSRF_COOKIE_NAME];
  }

  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    const payload = verifySessionToken(token);
    if (payload) {
      const resolved = resolveUserFromPayload(payload);
      if (resolved) {
        req.user = resolved;
      } else {
        clearSessionCookie(res, req);
      }
    } else {
      clearSessionCookie(res, req);
    }
  }

  next();
}

function isSameOriginHeader(req) {
  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const host = req.headers.host;
  if (!host) return false;

  const checkUrl = (urlStr) => {
    try {
      const u = new URL(urlStr);
      return u.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  };

  if (origin) return checkUrl(origin);
  if (referer) return checkUrl(referer);
  return true; // Non-browser clients without Origin/Referer
}

function csrfProtect(req, res, next) {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) return next();

  // Always block cross-origin browser requests
  if (!isSameOriginHeader(req)) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: cross-origin request rejected.'
    });
  }

  // For cookie-authenticated state-changing requests, require double-submit CSRF token
  const hasSessionCookie = Boolean(req.cookies && req.cookies[SESSION_COOKIE_NAME]);
  if (hasSessionCookie) {
    const cookieToken = req.cookies[CSRF_COOKIE_NAME] || '';
    const headerToken = req.headers['x-csrf-token'] || '';
    if (!cookieToken || !headerToken || !timingSafeEqualStr(cookieToken, String(headerToken))) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: invalid or missing CSRF token.'
      });
    }
  }

  next();
}

function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Please sign in.'
    });
  }
  return next();
}

function requireRole(...allowedRoles) {
  const roleSet = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please sign in.'
      });
    }
    if (!roleSet.has(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have permission to perform this action.'
      });
    }
    return next();
  };
}

function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.'
    });
  }
  if (req.user.role !== 'admin' || req.user.is_demo) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden: administrator access required.'
    });
  }
  return next();
}

function sendForbiddenHtml(res, message) {
  return res.status(403).type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>403 Forbidden - NeerThikana</title>
  <link rel="stylesheet" href="/css/style.css" />
</head>
<body style="background: var(--color-bg); min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px;">
  <main style="background: var(--color-surface); border: 1px solid var(--color-border); border-radius: 16px; padding: 40px; max-width: 480px; width: 100%; text-align: center; box-shadow: var(--shadow-md);">
    <div style="font-size: 2.5rem; margin-bottom: 12px;">&#128274;</div>
    <h1 style="font-family: var(--font-display); font-size: 1.75rem; color: var(--color-primary); margin-bottom: 8px;">Access Denied (403)</h1>
    <p style="color: var(--color-text-muted); margin-bottom: 24px;">${message}</p>
    <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
      <a href="/" class="btn btn-secondary">Return Home</a>
      <a href="/search" class="btn btn-primary">Explore Homes</a>
    </div>
  </main>
</body>
</html>`);
}

function requireAuthPage(req, res, next) {
  if (!req.user) {
    const redirect = encodeURIComponent(req.originalUrl || '/search');
    const msg = encodeURIComponent('Please login to continue');
    return res.redirect(302, `/login?msg=${msg}&redirect=${redirect}`);
  }
  return next();
}

function requireRolePage(allowedRoles, forbiddenMessage) {
  const roleSet = new Set(allowedRoles);
  return (req, res, next) => {
    if (!req.user) {
      const redirect = encodeURIComponent(req.originalUrl || '/');
      const msg = encodeURIComponent('Please login to access this page');
      return res.redirect(302, `/login?msg=${msg}&redirect=${redirect}`);
    }
    if (!roleSet.has(req.user.role)) {
      return sendForbiddenHtml(res, forbiddenMessage || 'You do not have permission to view this page.');
    }
    return next();
  };
}

function requireAdminPage(req, res, next) {
  if (!req.user) {
    const redirect = encodeURIComponent(req.originalUrl || '/admin');
    const msg = encodeURIComponent('Administrator sign-in required');
    return res.redirect(302, `/login?msg=${msg}&redirect=${redirect}`);
  }
  if (req.user.role !== 'admin' || req.user.is_demo) {
    return sendForbiddenHtml(res, 'Only authenticated administrators can access the Admin Portal.');
  }
  return next();
}

function rejectDemoWrite(req, res, next) {
  if (req.user && req.user.is_demo) {
    return res.status(403).json({
      success: false,
      code: 'DEMO_READ_ONLY',
      message: 'Isolated demo accounts are read-only. This action is disabled in demo mode.'
    });
  }
  return next();
}

module.exports = {
  DEMO_TENANT_ID,
  DEMO_LANDLORD_ID,
  DEMO_TENANT_EMAIL,
  DEMO_LANDLORD_EMAIL,
  getVirtualDemoUser,
  getAdminEnvConfig,
  attachSession,
  csrfProtect,
  requireAuth,
  requireRole,
  requireAdmin,
  rejectDemoWrite,
  requireAuthPage,
  requireRolePage,
  requireAdminPage
};
