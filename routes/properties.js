/**
 * NeerThikana - Public Properties & Search API Routes
 * Implements Feature 2: Search by Total Monthly Cost (including utilities)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { getAllRealityStatsMap, getPropertyRealityStats } = require('../utils/realityScore');

// GET /api/properties - Filter & Search with Total Monthly Cost & Reality Score (Nationwide)
router.get('/', async (req, res) => {
  try {
    const {
      thana,
      district,
      location,
      category,
      max_total_cost,
      min_total_cost,
      bedrooms,
      gas_type,
      has_lift,
      bachelor_allowed,
      reality_min,
      sort
    } = req.query;

    let properties = await db.query(`
      SELECT 
        p.*,
        c.base_rent,
        c.service_charge,
        c.est_gas_bill,
        c.est_water_bill,
        c.est_electricity_bill,
        c.advance_deposit_months,
        c.total_monthly_cost,
        (SELECT photo_url FROM property_photos ph WHERE ph.property_id = p.id AND ph.is_cover = 1 LIMIT 1) as cover_image
      FROM properties p
      JOIN property_costs c ON p.id = c.property_id
      WHERE p.status != 'inactive'
    `);

    const realityMap = getAllRealityStatsMap();
    const locFilter = (location || district || thana || '').trim();

    // Enrich properties with Reality Score stats from tenant reviews
    const enriched = properties.map(item => {
      const rStats = realityMap.get(Number(item.id)) || {
        reality_score: null,
        reality_breakdown: null,
        review_count: 0
      };
      return {
        ...item,
        reality_score: rStats.reality_score,
        reality_breakdown: rStats.reality_breakdown,
        review_count: rStats.review_count
      };
    });

    // In-memory filter pipeline (ensures seamless consistency across MySQL and fallback store)
    let filtered = enriched.filter(item => {
      // 1. Filter by Status (Only available properties on public search by default)
      if (item.status !== 'available') return false;

      // 2. Nationwide Location Filter (Supports 64 Districts + Dhaka Sub-areas)
      if (locFilter && locFilter.toLowerCase() !== 'all') {
        const lowerLoc = locFilter.toLowerCase();
        const itemDist = (item.district || '').toLowerCase();
        const itemThana = (item.thana || '').toLowerCase();
        const itemAddr = (item.area_address || '').toLowerCase();

        // Check if specific Dhaka sub-area (e.g., "Dhaka - Mirpur" or "Mirpur")
        if (lowerLoc.startsWith('dhaka - ') || lowerLoc.startsWith('dhaka-')) {
          const sub = lowerLoc.replace(/^dhaka\s*-\s*/, '').trim();
          if (itemDist !== 'dhaka') return false;
          if (!itemThana.includes(sub) && !itemAddr.includes(sub)) return false;
        } else if (lowerLoc === 'dhaka') {
          // All Dhaka listings
          if (itemDist !== 'dhaka') return false;
        } else {
          // General district or area match across all 64 districts
          const matches = itemDist.includes(lowerLoc) || itemThana.includes(lowerLoc) || itemAddr.includes(lowerLoc);
          if (!matches) return false;
        }
      }

      // 3. Filter by Category (Family, Bachelor, Sublet)
      if (category && category.toLowerCase() !== 'all') {
        if (item.category.toLowerCase() !== category.toLowerCase()) return false;
      }

      // 4. Feature 2: FILTER BY TOTAL MONTHLY COST
      const totalCost = Number(item.total_monthly_cost || (
        Number(item.base_rent) + Number(item.service_charge) + 
        Number(item.est_gas_bill) + Number(item.est_water_bill) + Number(item.est_electricity_bill)
      ));

      if (max_total_cost && !isNaN(Number(max_total_cost))) {
        if (totalCost > Number(max_total_cost)) return false;
      }

      if (min_total_cost && !isNaN(Number(min_total_cost))) {
        if (totalCost < Number(min_total_cost)) return false;
      }

      // 5. Filter by Bedrooms
      if (bedrooms && bedrooms !== 'all') {
        if (bedrooms === '4+' && item.bedrooms < 4) return false;
        if (bedrooms !== '4+' && item.bedrooms !== parseInt(bedrooms, 10)) return false;
      }

      // 6. Filter by Gas Type (Titas Line vs LPG Cylinder)
      if (gas_type && gas_type !== 'all') {
        if (item.gas_type !== gas_type) return false;
      }

      // 7. Filter by Lift
      if (has_lift !== undefined && has_lift !== 'all') {
        const liftVal = (has_lift === '1' || has_lift === 'true') ? 1 : 0;
        if (Number(item.has_lift) !== liftVal) return false;
      }

      // 8. Filter by Bachelor Allowed
      if (bachelor_allowed !== undefined && bachelor_allowed !== 'all') {
        const bachVal = (bachelor_allowed === '1' || bachelor_allowed === 'true') ? 1 : 0;
        if (Number(item.bachelor_allowed) !== bachVal) return false;
      }

      // 9. Filter by Minimum Reality Score (e.g. Reality Score 4.0+)
      if (reality_min && !isNaN(Number(reality_min))) {
        if (item.reality_score === null || Number(item.reality_score) < Number(reality_min)) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    if (sort === 'cost_asc') {
      filtered.sort((a, b) => Number(a.total_monthly_cost) - Number(b.total_monthly_cost));
    } else if (sort === 'cost_desc') {
      filtered.sort((a, b) => Number(b.total_monthly_cost) - Number(a.total_monthly_cost));
    } else if (sort === 'reality_desc') {
      filtered.sort((a, b) => {
        const scoreA = a.reality_score !== null ? Number(a.reality_score) : -1;
        const scoreB = b.reality_score !== null ? Number(b.reality_score) : -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.review_count || 0) - (a.review_count || 0);
      });
    } else {
      // Default: newest first
      filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    res.json({
      success: true,
      count: filtered.length,
      data: filtered
    });
  } catch (err) {
    console.error('Error in GET /api/properties:', err);
    res.status(500).json({ success: false, message: 'Server error fetching properties' });
  }
});

// GET /api/properties/:id - Detailed Property View
router.get('/:id', async (req, res) => {
  try {
    const propId = parseInt(req.params.id, 10);
    const properties = await db.query(`
      SELECT 
        p.*,
        c.base_rent,
        c.service_charge,
        c.est_gas_bill,
        c.est_water_bill,
        c.est_electricity_bill,
        c.advance_deposit_months,
        c.total_monthly_cost,
        u.full_name as landlord_name,
        u.phone as landlord_phone
      FROM properties p
      JOIN property_costs c ON p.id = c.property_id
      LEFT JOIN users u ON p.landlord_id = u.id
      WHERE p.id = ?
    `, [propId]);

    const property = properties.find(p => p.id === propId);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    // Compute explicit total monthly cost breakdown
    const baseRent = Number(property.base_rent);
    const serviceCharge = Number(property.service_charge);
    const gasBill = Number(property.est_gas_bill);
    const waterBill = Number(property.est_water_bill);
    const electricityBill = Number(property.est_electricity_bill);
    const totalMonthlyCost = baseRent + serviceCharge + gasBill + waterBill + electricityBill;
    const totalUtilityEstimate = serviceCharge + gasBill + waterBill + electricityBill;
    const advanceAmount = baseRent * Number(property.advance_deposit_months || 2);
    const realityStats = getPropertyRealityStats(propId);

    res.json({
      success: true,
      data: {
        ...property,
        reality_score: realityStats.reality_score,
        reality_breakdown: realityStats.reality_breakdown,
        review_count: realityStats.review_count,
        cost_breakdown: {
          base_rent: baseRent,
          service_charge: serviceCharge,
          est_gas_bill: gasBill,
          est_water_bill: waterBill,
          est_electricity_bill: electricityBill,
          total_utility_estimate: totalUtilityEstimate,
          total_monthly_cost: totalMonthlyCost,
          advance_deposit_months: property.advance_deposit_months,
          advance_amount: advanceAmount
        }
      }
    });
  } catch (err) {
    console.error('Error in GET /api/properties/:id:', err);
    res.status(500).json({ success: false, message: 'Server error fetching property details' });
  }
});

// GET /api/properties/meta/districts - Available Districts & Dhaka Sub-areas Summary
router.get('/meta/districts', async (req, res) => {
  try {
    const all = await db.query('SELECT district, thana, status FROM properties');
    const districtCounts = {};
    const dhakaThanas = {};

    all.forEach(p => {
      if (p.status === 'available') {
        const d = p.district || 'Dhaka';
        districtCounts[d] = (districtCounts[d] || 0) + 1;
        if (d === 'Dhaka') {
          dhakaThanas[p.thana] = (dhakaThanas[p.thana] || 0) + 1;
        }
      }
    });

    res.json({
      success: true,
      total_districts: Object.keys(districtCounts).length,
      total_available_homes: all.filter(p => p.status === 'available').length,
      districts: districtCounts,
      dhaka_thanas: dhakaThanas
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch district metadata' });
  }
});

// GET /api/properties/meta/thanas - Available Thanas summary
router.get('/meta/thanas', async (req, res) => {
  try {
    const all = await db.query('SELECT thana, status FROM properties');
    const counts = {};
    all.forEach(p => {
      if (p.status === 'available') {
        counts[p.thana] = (counts[p.thana] || 0) + 1;
      }
    });
    res.json({ success: true, data: counts });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch thana metadata' });
  }
});

module.exports = router;
