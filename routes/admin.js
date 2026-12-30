/**
 * NeerThikana - Admin Panel API Routes
 * Strictly protected by server-side requireAdmin middleware (401 logged-out, 403 non-admin).
 * Returns only whitelisted fields — never password hashes, OTPs, tokens, or secrets.
 */
const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidEnum,
  safeImageUrl,
  whitelistUser,
  getVerificationState
} = require('../utils/security');
const { getAllRealityStatsMap, getPlatformReviewSummary } = require('../utils/realityScore');

const ALLOWED_STATUSES = new Set(['available', 'rented', 'inactive']);
const ALLOWED_CATEGORIES = new Set(['family', 'bachelor_male', 'bachelor_female', 'sublet']);

// Apply requireAdmin to EVERY endpoint in /api/admin/*
router.use(requireAdmin);

// GET /api/admin/stats - High-level platform statistics
router.get('/stats', (req, res) => {
  try {
    const store = readStore();
    const props = getCollection(store, 'properties');
    const costs = getCollection(store, 'property_costs');
    const users = getCollection(store, 'users');
    const reviews = getCollection(store, 'reviews');
    const appointments = getCollection(store, 'visit_appointments');
    const leases = getCollection(store, 'lease_agreements');

    const available = props.filter(p => p.status === 'available').length;
    const rented = props.filter(p => p.status === 'rented').length;
    const uniqueDistricts = new Set(props.map(p => p.district)).size;
    const validIds = new Set(props.map(p => Number(p.id)));
    const reviewSummary = getPlatformReviewSummary(reviews, validIds);
    const totalRent = costs.reduce((acc, c) => acc + (parseFloat(c.base_rent) || 0), 0);
    const totalLivingCost = costs.reduce((acc, c) => acc + (parseFloat(c.total_monthly_cost) || 0), 0);

    res.json({
      success: true,
      data: {
        total_properties: props.length,
        available_properties: available,
        rented_properties: rented,
        total_users: users.length,
        total_reviews: reviewSummary.total_reviews,
        sample_reviews: reviewSummary.sample_reviews,
        verified_reviews: reviewSummary.verified_reviews,
        scored_properties: reviewSummary.scored_properties,
        average_reality_score: reviewSummary.average_reality_score,
        average_overall_rating: reviewSummary.average_overall_rating,
        total_appointments: appointments.length,
        total_leases: leases.length,
        unique_districts: uniqueDistricts,
        total_monthly_rent_volume: totalRent,
        total_monthly_living_volume: totalLivingCost
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading stats.' });
  }
});

// GET /api/admin/properties - Manage all listings with validated search/filter
router.get('/properties', (req, res) => {
  try {
    const search = sanitizeString(req.query.search, 100).toLowerCase();
    const district = sanitizeString(req.query.district, 60).toLowerCase();
    const status = sanitizeString(req.query.status, 20).toLowerCase();
    const category = sanitizeString(req.query.category, 30).toLowerCase();

    const store = readStore();
    const properties = getCollection(store, 'properties');
    const costs = getCollection(store, 'property_costs');
    const photos = getCollection(store, 'property_photos');
    const users = getCollection(store, 'users');
    const reviews = getCollection(store, 'reviews');

    const realityMap = getAllRealityStatsMap(reviews);

    let list = properties.map(p => {
      const cost = costs.find(c => Number(c.property_id) === Number(p.id)) || {};
      const photo = photos.find(ph => Number(ph.property_id) === Number(p.id) && ph.is_cover) ||
                    photos.find(ph => Number(ph.property_id) === Number(p.id)) || {};
      const landlord = users.find(u => Number(u.id) === Number(p.landlord_id)) || {};
      const rStats = realityMap.get(Number(p.id)) || {
        reality_score: null,
        average_rating: null,
        review_count: 0,
        sample_review_count: 0,
        verified_review_count: 0
      };

      return {
        id: Number(p.id),
        landlord_id: Number(p.landlord_id),
        title: p.title || '',
        district: p.district || 'Dhaka',
        thana: p.thana || '',
        area_address: p.area_address || '',
        category: p.category || 'family',
        status: p.status || 'available',
        base_rent: Number(cost.base_rent || 0),
        total_monthly_cost: Number(cost.total_monthly_cost || 0),
        cover_image: safeImageUrl(photo.photo_url),
        landlord_name: landlord.full_name || 'Landlord',
        landlord_phone: landlord.phone || '',
        review_count: rStats.review_count,
        sample_review_count: rStats.sample_review_count,
        verified_review_count: rStats.verified_review_count,
        reality_score: rStats.reality_score,
        average_rating: rStats.average_rating,
        verification: getVerificationState(p)
      };
    });

    if (search) {
      list = list.filter(p =>
        p.title.toLowerCase().includes(search) ||
        p.district.toLowerCase().includes(search) ||
        p.thana.toLowerCase().includes(search) ||
        p.area_address.toLowerCase().includes(search) ||
        String(p.id) === search
      );
    }

    if (district && district !== 'all') {
      list = list.filter(p => p.district.toLowerCase() === district);
    }

    if (status && status !== 'all' && isValidEnum(status, ALLOWED_STATUSES)) {
      list = list.filter(p => p.status === status);
    }

    if (category && category !== 'all' && isValidEnum(category, ALLOWED_CATEGORIES)) {
      list = list.filter(p => p.category === category);
    }

    res.json({
      success: true,
      count: list.length,
      data: list
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading properties.' });
  }
});

// DELETE /api/admin/properties/:id - Delete any listing
router.delete('/properties/:id', (req, res) => {
  try {
    const propId = parsePositiveInt(req.params.id);
    if (!propId) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const store = readStore();
    const properties = getCollection(store, 'properties');
    const initialCount = properties.length;
    store.properties = properties.filter(p => Number(p.id) !== propId);

    if (store.properties.length === initialCount) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    store.property_costs = getCollection(store, 'property_costs').filter(c => Number(c.property_id) !== propId);
    store.property_photos = getCollection(store, 'property_photos').filter(ph => Number(ph.property_id) !== propId);
    store.reviews = getCollection(store, 'reviews').filter(r => Number(r.property_id) !== propId);
    store.visit_appointments = getCollection(store, 'visit_appointments').filter(a => Number(a.property_id) !== propId);
    const removedConvIds = new Set(
      getCollection(store, 'conversations')
        .filter(c => Number(c.property_id) === propId)
        .map(c => Number(c.id))
    );
    store.conversations = getCollection(store, 'conversations').filter(c => Number(c.property_id) !== propId);
    store.messages = getCollection(store, 'messages').filter(m => !removedConvIds.has(Number(m.conversation_id)));

    writeStore(store);

    res.json({
      success: true,
      message: `Property ID #${propId} has been deleted.`
    });
  } catch (err) {
    return handleWriteError(res, err, 'Server error deleting property.');
  }
});

// GET /api/admin/users - Platform users directory (whitelisted fields only)
router.get('/users', (req, res) => {
  try {
    const store = readStore();
    const users = getCollection(store, 'users').map(u =>
      whitelistUser(u, { includeContact: true, includePlan: true })
    );
    res.json({
      success: true,
      data: users
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading users.' });
  }
});

module.exports = router;
