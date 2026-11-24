/**
 * NeerThikana (নীরঠিকানা)
 * Full-Stack Rental Platform for Dhaka, Bangladesh
 * Node.js + Express Server Entry Point
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./config/db');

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

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend assets (HTML, CSS, JS, images)
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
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
app.use('/api/auth', authRouter);
app.use('/api/subscriptions', subscriptionsRouter);

// Health check & DB mode status
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    platform: 'NeerThikana',
    coverage: 'All 64 Districts of Bangladesh',
    features: ['listings', 'total_cost_search', 'messaging', 'appointments', 'leases', 'split_calculator'],
    usingMySQL: db.isUsingMySQL(),
    timestamp: new Date().toISOString()
  });
});

// Page routing shortcuts for clean navigation
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/search', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'search.html'));
});

app.get('/property', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'property-details.html'));
});

app.get('/inventory', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'inventory.html'));
});

app.get('/post-property', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'property-form.html'));
});

app.get('/messages', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'messages.html'));
});

app.get('/appointments', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'appointments.html'));
});

app.get('/leases', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'leases.html'));
});

app.get('/lease-view', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'lease-view.html'));
});

app.get('/calculator', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'calculator.html'));
});

app.get('/map', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'map.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/dmp-form', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dmp-form.html'));
});

app.get('/dmp-view', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'dmp-view.html'));
});

app.get('/checkout', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'checkout.html'));
});

app.get('/payment-success', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'payment-success.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/pricing', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'pricing.html'));
});

// Start Server and Initialize Database
async function start() {
  await db.initDB();
  app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`  🏡 NeerThikana (নীরঠিকানা) Server Running`);
    console.log(`  📍 Local: http://localhost:${PORT}`);
    console.log(`  📋 Landlord Inventory: http://localhost:${PORT}/inventory`);
    console.log(`  🔍 Search by Total Cost: http://localhost:${PORT}/search`);
    console.log(`======================================================\n`);
  });
}

start();
