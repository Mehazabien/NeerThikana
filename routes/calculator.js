/**
 * NeerThikana - Rent & Utility Split Calculator API Routes
 * /calculate is public (stateless computation with strict validation).
 * /saved and /save require authentication and are scoped to req.user.id.
 */
const express = require('express');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const {
  sanitizeString,
  parseNumberInRange,
  sameUserId,
  createRateLimiter
} = require('../utils/security');

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many save requests. Please wait a moment.'
});

// POST /api/calculator/calculate - Stateless validated split calculator
router.post('/calculate', (req, res) => {
  try {
    const body = req.body || {};
    const title = sanitizeString(body.title, 120) || 'Flatshare Calculation';
    const monthStr = sanitizeString(body.month_year, 40) || 'Current Month';
    const baseRent = parseNumberInRange(body.total_rent, 0, 10000000, 0);
    const utils = (body.utilities && typeof body.utilities === 'object') ? body.utilities : {};

    const wat = parseNumberInRange(utils.wasa_water, 0, 1000000, 0);
    const gas = parseNumberInRange(utils.gas_bill, 0, 1000000, 0);
    const elec = parseNumberInRange(utils.electricity_prepaid, 0, 1000000, 0);
    const wifi = parseNumberInRange(utils.wifi_internet, 0, 1000000, 0);
    const maid = parseNumberInRange(utils.maid_khala, 0, 1000000, 0);
    const waste = parseNumberInRange(utils.waste_cleaning, 0, 1000000, 0);
    const other = parseNumberInRange(utils.other, 0, 1000000, 0);

    const totalUtilities = wat + gas + elec + wifi + maid + waste + other;
    const totalFlatExpense = baseRent + totalUtilities;

    const rawRoommates = Array.isArray(body.roommates) ? body.roommates.slice(0, 30) : [];
    const numMembers = rawRoommates.length > 0 ? rawRoommates.length : 1;
    const perPersonUtilityShare = Math.round(totalUtilities / numMembers);

    const memberBreakdown = rawRoommates.map((m, idx) => {
      const roomRent = parseNumberInRange(m && m.room_rent, 0, 10000000, baseRent / numMembers);
      const myUtility = idx === numMembers - 1
        ? totalUtilities - (perPersonUtilityShare * (numMembers - 1))
        : perPersonUtilityShare;
      return {
        name: sanitizeString(m && m.name, 80) || `Flatmate ${idx + 1}`,
        room_rent: Math.round(roomRent),
        utility_share: Math.round(myUtility),
        total_payable: Math.round(roomRent + myUtility)
      };
    });

    let summaryText = `🏡 *NeerThikana Flat Expense Split - ${monthStr}*\n`;
    summaryText += `📍 Flat: ${title}\n`;
    summaryText += `-----------------------------------\n`;
    summaryText += `💰 *Base Flat Rent:* ৳${Math.round(baseRent).toLocaleString('en-IN')}\n`;
    summaryText += `💡 *Shared Utilities:* ৳${Math.round(totalUtilities).toLocaleString('en-IN')}\n`;
    if (gas > 0) summaryText += `   • Gas Bill: ৳${Math.round(gas).toLocaleString('en-IN')}\n`;
    if (wat > 0) summaryText += `   • WASA Water: ৳${Math.round(wat).toLocaleString('en-IN')}\n`;
    if (elec > 0) summaryText += `   • Electricity Card: ৳${Math.round(elec).toLocaleString('en-IN')}\n`;
    if (wifi > 0) summaryText += `   • WiFi Internet: ৳${Math.round(wifi).toLocaleString('en-IN')}\n`;
    if (maid > 0) summaryText += `   • Maid Khala Salary: ৳${Math.round(maid).toLocaleString('en-IN')}\n`;
    if (waste > 0) summaryText += `   • Cleaning & Waste: ৳${Math.round(waste).toLocaleString('en-IN')}\n`;
    summaryText += `📊 *Total Monthly Expense:* ৳${Math.round(totalFlatExpense).toLocaleString('en-IN')}\n`;
    summaryText += `-----------------------------------\n`;
    summaryText += `👥 *Individual Breakdown (Rent + Utilities):*\n`;
    memberBreakdown.forEach((mb, i) => {
      summaryText += `${i + 1}. *${mb.name}*: ৳${mb.total_payable.toLocaleString('en-IN')} (Rent ৳${mb.room_rent.toLocaleString('en-IN')} + Bills ৳${mb.utility_share.toLocaleString('en-IN')})\n`;
    });
    summaryText += `-----------------------------------\n`;
    summaryText += `Generated via NeerThikana Smart Rental Bangladesh`;

    res.json({
      success: true,
      data: {
        title,
        month_year: monthStr,
        base_rent: Math.round(baseRent),
        total_utilities: Math.round(totalUtilities),
        total_expense: Math.round(totalFlatExpense),
        per_person_utility_share: perPersonUtilityShare,
        member_breakdown: memberBreakdown,
        clipboard_summary: summaryText
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Calculation error.' });
  }
});

// GET /api/calculator/saved - List authenticated user's saved calculations (admin sees all)
router.get('/saved', requireAuth, (req, res) => {
  try {
    const store = readStore();
    const all = getCollection(store, 'split_calculations');
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const scoped = isAdmin ? all : all.filter(s => sameUserId(s.user_id, req.user.id));
    res.json({ success: true, data: scoped });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch saved calculations.' });
  }
});

// POST /api/calculator/save - Save a validated split calculation owned by req.user.id
router.post('/save', requireAuth, rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const body = req.body || {};
    const store = readStore();
    const calcs = getCollection(store, 'split_calculations');
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;

    const calculation = {
      id: nextId(calcs),
      user_id: isAdmin ? null : req.user.id,
      title: sanitizeString(body.title, 120) || 'Flatshare Calculation',
      month_year: sanitizeString(body.month_year, 40) || 'Current Month',
      total_rent: parseNumberInRange(body.total_rent, 0, 10000000, 0),
      total_utilities: parseNumberInRange(body.total_utilities, 0, 10000000, 0),
      total_expense: parseNumberInRange(body.total_expense, 0, 20000000, 0),
      created_at: new Date().toISOString()
    };

    calcs.unshift(calculation);
    writeStore(store);

    res.status(201).json({
      success: true,
      message: 'Calculation saved successfully.',
      data: calculation
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to save calculation.');
  }
});

module.exports = router;
