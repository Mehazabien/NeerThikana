/**
 * NeerThikana - Public Properties & Search API Routes
 * Single source of truth for property counts, Reality Score, verification state,
 * and strict contact privacy (landlord phone masked by default and for demo users).
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { readStore, getCollection } = require('../utils/store');
const {
  getAllRealityStatsMap,
  getPropertyRealityStats,
  getPlatformReviewSummary
} = require('../utils/realityScore');
const { isPromotionActive } = require('../utils/planLimits');
const {
  sanitizeString,
  parsePositiveInt,
  parseNumberInRange,
  isValidEnum,
  sameUserId,
  whitelistPropertyPublic
} = require('../utils/security');

const ALLOWED_CATEGORIES = new Set(['family', 'bachelor_male', 'bachelor_female', 'sublet']);
const ALLOWED_GAS_TYPES = new Set(['titas_line', 'lpg_cylinder', 'none']);
const ALLOWED_SORTS = new Set(['newest', 'cost_asc', 'cost_desc', 'reality_desc']);

function computeTotalMonthlyCost(item) {
  return Number(item.total_monthly_cost || (
    Number(item.base_rent || 0) +
    Number(item.service_charge || 0) +
    Number(item.est_gas_bill || 0) +
    Number(item.est_water_bill || 0) +
    Number(item.est_electricity_bill || 0)
  ));
}

function getContactAccess(reqUser, property) {
  if (!reqUser) {
    return { allowed: false, reason: 'login_required' };
  }
  const isAdmin = reqUser.role === 'admin' && !reqUser.is_demo;
  if (isAdmin || sameUserId(property.landlord_id, reqUser.id)) {
    return { allowed: true, reason: 'authorized' };
  }
  if (reqUser.is_demo) {
    return { allowed: false, reason: 'demo_masked' };
  }

  try {
    const store = readStore();
    const convs = getCollection(store, 'conversations');
    const appts = getCollection(store, 'visit_appointments');
    const propId = Number(property.id);

    const hasConversation = convs.some(c =>
      Number(c.property_id) === propId && sameUserId(c.tenant_id, reqUser.id)
    );
    const hasApprovedVisit = appts.some(a =>
      Number(a.property_id) === propId &&
      sameUserId(a.tenant_id, reqUser.id) &&
      (a.status === 'accepted' || a.status === 'completed')
    );

    if (hasConversation || hasApprovedVisit) {
      return { allowed: true, reason: 'authorized' };
    }
  } catch {
    return { allowed: false, reason: 'interaction_required' };
  }

  return { allowed: false, reason: 'interaction_required' };
}

// GET /api/properties/meta/stats - Single source of truth for homepage, search, and admin counts
router.get('/meta/stats', async (req, res) => {
  try {
    const all = await db.query(`
      SELECT p.id, p.district, p.status, c.base_rent, c.service_charge, c.est_gas_bill, c.est_water_bill, c.est_electricity_bill, c.total_monthly_cost
      FROM properties p
      JOIN property_costs c ON p.id = c.property_id
    `);

    const available = all.filter(p => p.status === 'available');
    const validIds = new Set(all.map(p => Number(p.id)));
    const reviewSummary = getPlatformReviewSummary(null, validIds);
    const districtSet = new Set(available.map(p => p.district || 'Dhaka'));

    const maxCost = available.reduce((max, p) => Math.max(max, computeTotalMonthlyCost(p)), 0);
    const recommendedSliderMax = Math.max(80000, Math.ceil(maxCost / 5000) * 5000);

    res.json({
      success: true,
      data: {
        total_properties: all.length,
        available_properties: available.length,
        total_districts: districtSet.size,
        total_reviews: reviewSummary.total_reviews,
        sample_reviews: reviewSummary.sample_reviews,
        verified_reviews: reviewSummary.verified_reviews,
        scored_properties: reviewSummary.scored_properties,
        unscored_properties: Math.max(0, available.length - reviewSummary.scored_properties),
        average_reality_score: reviewSummary.average_reality_score,
        average_overall_rating: reviewSummary.average_overall_rating,
        max_total_cost: maxCost,
        recommended_slider_max: recommendedSliderMax,
        sample_data_mode: true
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch platform statistics.' });
  }
});

// GET /api/properties - Login-gated search & filter (anonymous receives 401)
router.get('/', requireAuth, async (req, res) => {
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
        average_rating: null,
        review_count: 0,
        sample_review_count: 0,
        verified_review_count: 0
      };
      return {
        ...item,
        is_featured: isPromotionActive(item) ? 1 : 0,
        reality_score: rStats.reality_score,
        reality_breakdown: rStats.reality_breakdown,
        overall_rating: rStats.average_rating,
        review_count: rStats.review_count,
        sample_review_count: rStats.sample_review_count,
        verified_review_count: rStats.verified_review_count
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

      const totalCost = computeTotalMonthlyCost(item);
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
      filtered.sort((a, b) => computeTotalMonthlyCost(a) - computeTotalMonthlyCost(b));
    } else if (sort === 'cost_desc') {
      filtered.sort((a, b) => computeTotalMonthlyCost(b) - computeTotalMonthlyCost(a));
    } else if (sort === 'reality_desc') {
      filtered.sort((a, b) => {
        const scoreA = a.reality_score !== null ? Number(a.reality_score) : -1;
        const scoreB = b.reality_score !== null ? Number(b.reality_score) : -1;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.review_count || 0) - (a.review_count || 0);
      });
    } else {
      // Default: featured promoted listings first, then newest
      filtered.sort((a, b) => {
        const featA = Number(a.is_featured ? 1 : 0);
        const featB = Number(b.is_featured ? 1 : 0);
        if (featB !== featA) return featB - featA;
        return new Date(b.created_at) - new Date(a.created_at);
      });
    }

    const totalAvailable = enriched.filter(i => i.status === 'available').length;
    const safeData = filtered.map(item => whitelistPropertyPublic(item, {
      includeLandlordPhone: false,
      includeExactLocation: false
    }));

    res.json({
      success: true,
      count: safeData.length,
      total_available: totalAvailable,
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

// GET /api/properties/:id - Login-gated Property View (exact address/coords/phone only for authorized users)
router.get('/:id', requireAuth, async (req, res) => {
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

    const contactAccess = getContactAccess(req.user, property);

    const safeProperty = whitelistPropertyPublic(
      {
        ...property,
        is_featured: isPromotionActive(property) ? 1 : 0,
        reality_score: realityStats.reality_score,
        reality_breakdown: realityStats.reality_breakdown,
        overall_rating: realityStats.average_rating,
        review_count: realityStats.review_count,
        sample_review_count: realityStats.sample_review_count,
        verified_review_count: realityStats.verified_review_count
      },
      {
        includeLandlordPhone: contactAccess.allowed,
        includeExactLocation: contactAccess.allowed
      }
    );

    res.json({
      success: true,
      data: {
        ...safeProperty,
        contact_hidden: !contactAccess.allowed,
        contact_access_reason: contactAccess.reason,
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
