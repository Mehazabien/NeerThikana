/**
 * NeerThikana - Reviews & Reality Score API Routes
 * - Distinguishes Sample/Demo Reviews from real Verified Tenant reviews.
 * - A review is marked verified_tenant=true ONLY when linked to an active lease record.
 * - Returns null (not 0) for average_rating and reality_score when a property has no reviews.
 */
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  parseIntInRange,
  sanitizeString,
  sameUserId,
  createRateLimiter
} = require('../utils/security');
const { calculateRealityStats, clampStar } = require('../utils/realityScore');

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many review submissions. Please wait a moment.'
});

function hasVerifiedActiveLease(store, user, propId) {
  if (!user || user.is_demo || user.role === 'admin') return false;
  const leases = getCollection(store, 'lease_agreements');
  return leases.some(l =>
    Number(l.property_id) === Number(propId) &&
    sameUserId(l.tenant_id, user.id) &&
    l.status === 'active'
  );
}

function whitelistReview(r) {
  const isSample = r.is_sample === true;
  const isVerifiedTenant = !isSample && r.verified_tenant === true;
  return {
    id: Number(r.id),
    property_id: Number(r.property_id),
    user_name: r.user_name || 'Reviewer',
    user_role: isSample ? 'Sample Review' : (isVerifiedTenant ? 'Verified Tenant' : 'Community Reviewer'),
    is_sample: isSample,
    verified_tenant: isVerifiedTenant,
    rating: Number(r.rating || 4),
    gas_rating: Number(r.gas_rating || r.rating || 4),
    water_rating: Number(r.water_rating || r.rating || 4),
    electricity_rating: Number(r.electricity_rating || r.rating || 4),
    security_rating: Number(r.security_rating || r.rating || 4),
    landlord_rating: Number(r.landlord_rating || r.rating || 4),
    review_text: r.review_text || '',
    created_at: r.created_at
  };
}

// GET /api/reviews/property/:id - Fetch reviews, star breakdown, and Reality Score
router.get('/property/:id', (req, res) => {
  try {
    const propId = parsePositiveInt(req.params.id);
    if (!propId) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const store = readStore();
    const reviews = getCollection(store, 'reviews')
      .filter(r => Number(r.property_id) === propId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviews.forEach(r => {
      const star = clampStar(r.rating, 4);
      breakdown[star] = (breakdown[star] || 0) + 1;
    });

    const reality = calculateRealityStats(reviews);

    res.json({
      success: true,
      data: {
        property_id: propId,
        average_rating: reality.average_rating,
        total_reviews: reality.review_count,
        sample_review_count: reality.sample_review_count,
        verified_review_count: reality.verified_review_count,
        rating_breakdown: breakdown,
        reality_score: reality.reality_score,
        reality_breakdown: reality.reality_breakdown,
        reviews: reviews.map(whitelistReview)
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load reviews.' });
  }
});

// POST /api/reviews - Submit a review (verified_tenant ONLY if active lease exists)
router.post('/', requireAuth, writeLimiter, (req, res) => {
  try {
    const propId = parsePositiveInt(req.body.property_id);
    const reviewText = sanitizeString(req.body.review_text, 1500);

    if (!propId) {
      return res.status(400).json({ success: false, message: 'Valid Property ID is required.' });
    }
    if (!reviewText) {
      return res.status(400).json({ success: false, message: 'Review text cannot be empty.' });
    }

    const store = readStore();
    const properties = getCollection(store, 'properties');
    const prop = properties.find(p => Number(p.id) === propId);
    if (!prop) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const gasRating = req.body.gas_rating !== undefined ? parseIntInRange(req.body.gas_rating, 1, 5, null) : null;
    const waterRating = req.body.water_rating !== undefined ? parseIntInRange(req.body.water_rating, 1, 5, null) : null;
    const elecRating = req.body.electricity_rating !== undefined ? parseIntInRange(req.body.electricity_rating, 1, 5, null) : null;
    const secRating = req.body.security_rating !== undefined ? parseIntInRange(req.body.security_rating, 1, 5, null) : null;
    const landlordRating = req.body.landlord_rating !== undefined ? parseIntInRange(req.body.landlord_rating, 1, 5, null) : null;

    const rawCats = [
      [req.body.gas_rating, gasRating],
      [req.body.water_rating, waterRating],
      [req.body.electricity_rating, elecRating],
      [req.body.security_rating, secRating],
      [req.body.landlord_rating, landlordRating]
    ];
    if (rawCats.some(([raw, parsed]) => raw !== undefined && parsed === null)) {
      return res.status(400).json({ success: false, message: 'Each category rating must be an integer between 1 and 5.' });
    }

    let starRating = req.body.rating !== undefined ? parseIntInRange(req.body.rating, 1, 5, null) : null;
    const allCatsPresent = rawCats.every(([, parsed]) => parsed !== null);
    if (starRating === null && allCatsPresent) {
      starRating = Math.round((gasRating + waterRating + elecRating + secRating + landlordRating) / 5);
    }

    if (starRating === null) {
      return res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5.' });
    }

    const reviews = getCollection(store, 'reviews');
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const isSample = Boolean(req.user.is_demo);
    const verifiedTenant = !isSample && hasVerifiedActiveLease(store, req.user, propId);
    const customLabel = sanitizeString(req.body.user_name, 80);

    const newReview = {
      id: nextId(reviews),
      property_id: propId,
      user_id: isAdmin ? null : req.user.id,
      user_name: customLabel || req.user.full_name || 'Reviewer',
      user_role: isSample ? 'Sample Review' : (verifiedTenant ? 'Verified Tenant' : 'Community Reviewer'),
      is_sample: isSample,
      verified_tenant: verifiedTenant,
      rating: starRating,
      gas_rating: gasRating || starRating,
      water_rating: waterRating || starRating,
      electricity_rating: elecRating || starRating,
      security_rating: secRating || starRating,
      landlord_rating: landlordRating || starRating,
      review_text: reviewText,
      created_at: new Date().toISOString()
    };

    reviews.unshift(newReview);
    writeStore(store);

    const propReviews = reviews.filter(r => Number(r.property_id) === propId);
    const updatedReality = calculateRealityStats(propReviews);

    res.status(201).json({
      success: true,
      message: 'Review posted successfully.',
      data: whitelistReview(newReview),
      reality_score: updatedReality.reality_score,
      reality_breakdown: updatedReality.reality_breakdown,
      average_rating: updatedReality.average_rating,
      review_count: updatedReality.review_count
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to submit review.');
  }
});

// DELETE /api/reviews/:id - Author or admin only
router.delete('/:id', requireAuth, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'Invalid review ID.' });
    }
    const store = readStore();
    const reviews = getCollection(store, 'reviews');
    const review = reviews.find(r => Number(r.id) === id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    if (!isAdmin && !sameUserId(review.user_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you cannot delete another user\'s review.' });
    }
    store.reviews = reviews.filter(r => Number(r.id) !== id);
    writeStore(store);
    res.json({ success: true, message: 'Review deleted.' });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to delete review.');
  }
});

// GET /api/reviews/recent - Recent reviews platform-wide (whitelisted fields only)
router.get('/recent', (req, res) => {
  try {
    const store = readStore();
    const reviews = getCollection(store, 'reviews').slice(0, 10).map(whitelistReview);
    res.json({ success: true, data: reviews });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load recent reviews.' });
  }
});

module.exports = router;
