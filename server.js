/**
 * NeerThikana (নীরঠিকানা)
 * Full-Stack Rental Platform for Bangladesh
 * Hardened Node.js + Express Server Entry Point
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./config/db');
const {
  IS_PRODUCTION,
  getSessionSecret,
  createRateLimiter
} = require('./utils/security');
const {
  attachSession,
  csrfProtect,
  requireAuthPage,
  requireRolePage,
  requireAdminPage
} = require('./middleware/auth');

const propertiesRouter = require('./routes/properties');
const inventoryRouter = require('./routes/inventory');
const messagesRouter = require('./routes/messages');
const appointmentsRouter = require('./routes/appointments');
const leasesRouter = require('./routes/leases');
const calculatorRouter = require('./routes/calculator');
const reviewsRouter = require('./routes/reviews');
const adminRouter = require('./routes/admin');
const dmpRouter = require('./routes/dmp');
const paymentsRouter = require('./routes/payments');
const authRouter = require('./routes/auth');
const subscriptionsRouter = require('./routes/subscriptions');

// Fail fast in production if SESSION_SECRET is missing or weak
getSessionSecret();

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);
const publicDir = path.join(__dirname, 'public');

app.disable('x-powered-by');
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

// Security Headers + Content-Security-Policy tailored to existing site assets
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (IS_PRODUCTION) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://unpkg.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://unpkg.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: https://images.unsplash.com https://*.tile.openstreetmap.org https://unpkg.com",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'"
  ].join('; ');
  res.setHeader('Content-Security-Policy', csp);
  next();
});

// Restricted CORS (same-origin only in production; optional explicit ALLOWED_ORIGINS allowlist)
const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(o => o.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true); // Same-origin or non-browser client
    if (allowedOrigins.includes(origin)) return callback(null, true);
    if (!IS_PRODUCTION && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));

// Body size limits
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

// Attach verified server-side session & CSRF cookie
app.use(attachSession);

// General API rate limit & CSRF protection for cookie-authenticated state changes
const generalApiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 180,
  message: 'Too many requests. Please slow down.'
});
app.use('/api', generalApiLimiter, csrfProtect);

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/properties', propertiesRouter);
app.use('/api/landlord', inventoryRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/appointments', appointmentsRouter);
app.use('/api/leases', leasesRouter);
app.use('/api/calculator', calculatorRouter);
app.use('/api/reviews', reviewsRouter);
app.use('/api/admin', adminRouter);
app.use('/api/dmp', dmpRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/subscriptions', subscriptionsRouter);

// Health check (minimal non-sensitive metadata)
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    platform: 'NeerThikana',
    coverage: 'All 64 Districts of Bangladesh',
    usingMySQL: db.isUsingMySQL(),
    timestamp: new Date().toISOString()
  });
});

// Unknown API endpoint handler
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found.' });
});

// ============================================================================
// Server-Side Protected Page Routes (MUST be declared BEFORE express.static
// so direct requests to /admin.html, /inventory.html, etc. cannot bypass auth!)
// ============================================================================
const sendPage = (filename) => (req, res) => {
  res.sendFile(path.join(publicDir, filename));
};

// Public pages
app.get(['/', '/index.html'], sendPage('index.html'));
app.get(['/login', '/login.html'], sendPage('login.html'));
app.get(['/pricing', '/pricing.html'], sendPage('pricing.html'));
app.get(['/calculator', '/calculator.html'], sendPage('calculator.html'));

// Auth-required browsing & user pages
app.get(['/search', '/search.html'], requireAuthPage, sendPage('search.html'));
app.get(['/map', '/map.html'], requireAuthPage, sendPage('map.html'));
app.get(['/property', '/property-details.html'], requireAuthPage, sendPage('property-details.html'));
app.get(['/messages', '/messages.html'], requireAuthPage, sendPage('messages.html'));
app.get(['/appointments', '/appointments.html'], requireAuthPage, sendPage('appointments.html'));
app.get(['/leases', '/leases.html'], requireAuthPage, sendPage('leases.html'));
app.get(['/lease-view', '/lease-view.html'], requireAuthPage, sendPage('lease-view.html'));
app.get(['/dmp-form', '/dmp-form.html'], requireAuthPage, sendPage('dmp-form.html'));
app.get(['/dmp-view', '/dmp-view.html'], requireAuthPage, sendPage('dmp-view.html'));
app.get(['/checkout', '/checkout.html'], requireAuthPage, sendPage('checkout.html'));
app.get(['/payment-success', '/payment-success.html'], requireAuthPage, sendPage('payment-success.html'));

// Landlord & Admin only pages
app.get(['/inventory', '/inventory.html'],
  requireRolePage(['landlord', 'admin'], 'Only landlords and administrators can access Property Inventory.'),
  sendPage('inventory.html')
);
app.get(['/post-property', '/property-form.html'],
  requireRolePage(['landlord', 'admin'], 'Only landlords and administrators can post new listings.'),
  sendPage('property-form.html')
);

// Admin ONLY page (redirect to /login if logged out, 403 if tenant/landlord)
app.get(['/admin', '/admin.html'], requireAdminPage, sendPage('admin.html'));

// Serve static assets (CSS, JS, images) — protected HTML routes are already intercepted above
app.use(express.static(publicDir, { index: false }));

// Branded 404 page for unknown HTML routes
app.use((req, res) => {
  res.status(404).sendFile(path.join(publicDir, '404.html'));
});

// Global Error Handler (never leaks stack traces or internal errors)
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'Request payload is too large.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ success: false, message: 'Invalid JSON request body.' });
  }
  console.error('[SERVER] Unhandled error:', err && err.message ? err.message : 'Unknown error');
  if (req.path.startsWith('/api')) {
    return res.status(500).json({ success: false, message: 'Internal server error.' });
  }
  return res.status(500).send('Internal server error.');
});

// Start Server and Initialize Database
async function start() {
  await db.initDB();
  app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`  NeerThikana Server Running`);
    console.log(`  Local: http://localhost:${PORT}`);
    console.log(`======================================================\n`);
  });
}

if (require.main === module) {
  start();
}

module.exports = app;
