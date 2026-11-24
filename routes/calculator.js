/**
 * NeerThikana - Rent & Utility Split Calculator API Routes
 * Implements Feature 6: Flatshare / Bachelor Mess Expense Splitter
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

// POST /api/calculator/calculate - Calculate split and format breakdown
router.post('/calculate', (req, res) => {
  try {
    const {
      title,
      month_year,
      total_rent,
      utilities, // { wasa_water, gas_bill, electricity_prepaid, wifi_internet, maid_khala, waste_cleaning, other }
      roommates // [ { name, room_rent, is_fixed_rent } ]
    } = req.body;

    const baseRent = parseFloat(total_rent || 0);

    const wat = parseFloat(utilities.wasa_water || 0);
    const gas = parseFloat(utilities.gas_bill || 0);
    const elec = parseFloat(utilities.electricity_prepaid || 0);
    const wifi = parseFloat(utilities.wifi_internet || 0);
    const maid = parseFloat(utilities.maid_khala || 0);
    const waste = parseFloat(utilities.waste_cleaning || 0);
    const other = parseFloat(utilities.other || 0);

    const totalUtilities = wat + gas + elec + wifi + maid + waste + other;
    const totalFlatExpense = baseRent + totalUtilities;

    const numMembers = Array.isArray(roommates) && roommates.length > 0 ? roommates.length : 1;
    const perPersonUtilityShare = Math.round(totalUtilities / numMembers);

    // Calculate individual member shares
    const memberBreakdown = (roommates || []).map((m, idx) => {
      const roomRent = parseFloat(m.room_rent || (baseRent / numMembers));
      const myUtility = idx === numMembers - 1
        ? totalUtilities - (perPersonUtilityShare * (numMembers - 1)) // ensure exact cents balance
        : perPersonUtilityShare;
      const totalPayable = roomRent + myUtility;

      return {
        name: m.name || `Flatmate ${idx + 1}`,
        room_rent: Math.round(roomRent),
        utility_share: Math.round(myUtility),
        total_payable: Math.round(totalPayable)
      };
    });

    // Generate WhatsApp / Messenger copyable text summary
    const monthStr = month_year || 'Current Month';
    let summaryText = `🏡 *NeerThikana Flat Expense Split - ${monthStr}*\n`;
    if (title) summaryText += `📍 Flat: ${title}\n`;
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
        title: title || 'Flatshare Calculation',
        month_year: monthStr,
        base_rent: Math.round(baseRent),
        total_utilities: Math.round(totalUtilities),
        total_expense: Math.round(totalFlatExpense),
        per_person_utility_share: perPersonUtilityShare,
        member_breakdown: memberBreakdown,
        clipboard_summary: summaryText
      }
    });
  } catch (err) {
    console.error('Error calculating split:', err);
    res.status(500).json({ success: false, message: 'Calculation error' });
  }
});

// GET /api/calculator/saved - List saved calculations
router.get('/saved', (req, res) => {
  try {
    const store = getStore();
    res.json({
      success: true,
      data: store.split_calculations || []
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch saved calculations' });
  }
});

// POST /api/calculator/save - Save a split calculation
router.post('/save', (req, res) => {
  try {
    const store = getStore();
    if (!store.split_calculations) store.split_calculations = [];

    const newId = store.split_calculations.length > 0
      ? Math.max(...store.split_calculations.map(s => s.id)) + 1
      : 1;

    const calculation = {
      id: newId,
      ...req.body,
      created_at: new Date().toISOString()
    };

    store.split_calculations.unshift(calculation);
    saveStore(store);

    res.status(201).json({
      success: true,
      message: 'Calculation saved successfully!',
      data: calculation
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to save calculation' });
  }
});

module.exports = router;
