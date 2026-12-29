/**
 * NeerThikana - Public Properties & Search API Routes
 * Strictly validates filters/sort fields, whitelists returned fields,
 * and masks landlord contact info unless viewer is authorized.
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { getAllRealityStatsMap, getPropertyRealityStats } = require('../utils/realityScore');
const {
  sanitizeString,
  parsePositiveInt,
  parseNumberInRange,
  isValidEnum,
  whitelistPropertyPublic
} = require('../utils/security');

const ALLOWED_CATEGORIES = new Set(['family', 'bachelor_male', 'bachelor_female', 'sublet']);
const ALLOWED_GAS_TYPES = new Set(['titas_line', 'lpg_cylinder', 'none']);
const ALLOWED_SORTS = new Set(['newest', 'cost_asc', 'cost_desc', 'reality_desc']);

// GET /api/properties - Filter & Search with Total Monthly Cost & Reality Score (Nationwide)
router.get('/', async (req, res) => {
  try {
    const thana = sanitizeString(req.query.thana, 80);
    const district = sanitizeString(req.query.district, 80);
    const location = sanitizeString(req.query.location, 80);
    const category = sanitizeString(req.query.category, 30).toLowerCase();
    const maxTotalCost = parseNumberInRange(req.query.max_total_cost, 0, 10000000, null);
    const minTotalCost = parseNumberInRange(req.query.min_total_cost, 0, 10000000, null);
    const bedrooms = sanitizeString(req.query.bedrooms, 10);
    const gasType = sanitizeString(req.query.gas_type, 30).toLowerCase();
    const hasLift = sanitizeString(req.query.has_lift, 10).toLowerCase();
    const bachelorAllowed = sanitizeString(req.query.bachelor_allowed, 10).toLowerCase();
    const realityMin = parseNumberInRange(req.query.reality_min, 0, 5, null);
    const sortRaw = sanitizeString(req.query.sort, 20).toLowerCase();
    const sort = isValidEnum(sortRaw, ALLOWED_SORTS) ? sortRaw : 'newest';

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
        (SELECT photo_url FROM property_photos ph WHERE ph.property_id = p.id AND ph.is_cover = 1 LIMIT 1) as cover_image
      FROM properties p
      JOIN property_costs c ON p.id = c.property_id
      WHERE p.status != 'inactive'
    `);

    const realityMap = getAllRealityStatsMap();
    const locFilter = (location || district || thana || '').trim();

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

    const filtered = enriched.filter(item => {
      if (item.status !== 'available') return false;

      if (locFilter && locFilter.toLowerCase() !== 'all') {
        const lowerLoc = locFilter.toLowerCase();
        const itemDist = (item.district || '').toLowerCase();
        const itemThana = (item.thana || '').toLowerCase();
        const itemAddr = (item.area_address || '').toLowerCase();

        if (lowerLoc.startsWith('dhaka - ') || lowerLoc.startsWith('dhaka-')) {
          const sub = lowerLoc.replace(/^dhaka\s*-\s*/, '').trim();
          if (itemDist !== 'dhaka') return false;
          if (!itemThana.includes(sub) && !itemAddr.includes(sub)) return false;
        } else if (lowerLoc === 'dhaka') {
          if (itemDist !== 'dhaka') return false;
        } else {
          if (!itemDist.includes(lowerLoc) && !itemThana.includes(lowerLoc) && !itemAddr.includes(lowerLoc)) {
            return false;
          }
        }
      }

      if (category && category !== 'all') {
        if (!isValidEnum(category, ALLOWED_CATEGORIES)) return false;
        if ((item.category || '').toLowerCase() !== category) return false;
      }

      const totalCost = Number(item.total_monthly_cost || (
        Number(item.base_rent) + Number(item.service_charge) +
        Number(item.est_gas_bill) + Number(item.est_water_bill) + Number(item.est_electricity_bill)
      ));

      if (maxTotalCost !== null && totalCost > maxTotalCost) return false;
      if (minTotalCost !== null && totalCost < minTotalCost) return false;

      if (bedrooms && bedrooms !== 'all') {
        if (bedrooms === '4+') {
          if (Number(item.bedrooms) < 4) return false;
        } else {
          const bInt = parsePositiveInt(bedrooms);
          if (bInt === null || Number(item.bedrooms) !== bInt) return false;
        }
      }

      if (gasType && gasType !== 'all') {
        if (!isValidEnum(gasType, ALLOWED_GAS_TYPES)) return false;
        if (item.gas_type !== gasType) return false;
      }

      if (hasLift && hasLift !== 'all') {
        const liftVal = (hasLift === '1' || hasLift === 'true') ? 1 : 0;
        if (Number(item.has_lift) !== liftVal) return false;
      }

      if (bachelorAllowed && bachelorAllowed !== 'all') {
        const bachVal = (bachelorAllowed === '1' || bachelorAllowed === 'true') ? 1 : 0;
        if (Number(item.bachelor_allowed) !== bachVal) return false;
      }

      if (realityMin !== null) {
        if (item.reality_score === null || Number(item.reality_score) < realityMin) {
          return false;
        }
      }

      return true;
    });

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
      filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    const safeData = filtered.map(item => whitelistPropertyPublic(item, { includeLandlordPhone: false }));

    res.json({
      success: true,
      count: safeData.length,
      data: safeData
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error fetching properties.' });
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
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch district metadata.' });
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
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch thana metadata.' });
  }
});

// GET /api/properties/:id - Detailed Property View (masks landlord phone unless authenticated)
router.get('/:id', async (req, res) => {
  try {
    const propId = parsePositiveInt(req.params.id);
    if (!propId) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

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

    const property = properties.find(p => Number(p.id) === propId);
    if (!property) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const baseRent = Number(property.base_rent);
    const serviceCharge = Number(property.service_charge);
    const gasBill = Number(property.est_gas_bill);
    const waterBill = Number(property.est_water_bill);
    const electricityBill = Number(property.est_electricity_bill);
    const totalMonthlyCost = baseRent + serviceCharge + gasBill + waterBill + electricityBill;
    const totalUtilityEstimate = serviceCharge + gasBill + waterBill + electricityBill;
    const advanceAmount = baseRent * Number(property.advance_deposit_months || 2);
    const realityStats = getPropertyRealityStats(propId);

    // Reveal full landlord contact ONLY to authenticated users (not anonymous visitors)
    const canSeeContact = Boolean(req.user);

    const safeProperty = whitelistPropertyPublic(
      {
        ...property,
        reality_score: realityStats.reality_score,
        reality_breakdown: realityStats.reality_breakdown,
        review_count: realityStats.review_count
      },
      { includeLandlordPhone: canSeeContact }
    );

    res.json({
      success: true,
      data: {
        ...safeProperty,
        contact_hidden: !canSeeContact,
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
  } catch {
    res.status(500).json({ success: false, message: 'Server error fetching property details.' });
  }
});

module.exports = router;
