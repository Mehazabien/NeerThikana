/**
 * NeerThikana - Reviews & Reality Score API Routes
 * - Reviewer display name comes strictly from authenticated session (no impersonation!)
 * - Prevents reviewing own property & duplicate reviews per user/property
 * - Supports PUT /api/reviews/:id (edit own) & DELETE /api/reviews/:id (author/admin)
 * - Verified Tenant ONLY when non-demo user has an active, tenant-accepted lease
 */
const express = require('express');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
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
    l.tenant_accepted === true &&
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
    created_at: r.created_at,
    updated_at: r.updated_at || null
  };
}

function parseRatings(body) {
  const gasRating = body.gas_rating !== undefined ? parseIntInRange(body.gas_rating, 1, 5, null) : null;
  const waterRating = body.water_rating !== undefined ? parseIntInRange(body.water_rating, 1, 5, null) : null;
  const elecRating = body.electricity_rating !== undefined ? parseIntInRange(body.electricity_rating, 1, 5, null) : null;
  const secRating = body.security_rating !== undefined ? parseIntInRange(body.security_rating, 1, 5, null) : null;
  const landlordRating = body.landlord_rating !== undefined ? parseIntInRange(body.landlord_rating, 1, 5, null) : null;

  const rawCats = [
    [body.gas_rating, gasRating],
    [body.water_rating, waterRating],
    [body.electricity_rating, elecRating],
    [body.security_rating, secRating],
    [body.landlord_rating, landlordRating]
  ];
  if (rawCats.some(([raw, parsed]) => raw !== undefined && parsed === null)) {
    return { error: 'Each category rating must be an integer between 1 and 5.' };
  }

  let starRating = body.rating !== undefined ? parseIntInRange(body.rating, 1, 5, null) : null;
  const allCatsPresent = rawCats.every(([, parsed]) => parsed !== null);
  if (starRating === null && allCatsPresent) {
    starRating = Math.round((gasRating + waterRating + elecRating + secRating + landlordRating) / 5);
  }
  if (starRating === null) {
    return { error: 'Rating must be an integer between 1 and 5.' };
  }

  return {
    rating: starRating,
    gas_rating: gasRating || starRating,
    water_rating: waterRating || starRating,
    electricity_rating: elecRating || starRating,
    security_rating: secRating || starRating,
    landlord_rating: landlordRating || starRating
  };
}

// GET /api/reviews/property/:id
router.get('/property/:id', (req, res) => {
  try {
    const propId = parsePositiveInt(req.params.id);
    if (!propId) return res.status(400).json({ success: false, message: 'Invalid property ID.' });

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

// POST /api/reviews
router.post('/', requireAuth, rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const propId = parsePositiveInt(req.body.property_id);
    const reviewText = sanitizeString(req.body.review_text, 1500);

    if (!propId) return res.status(400).json({ success: false, message: 'Valid Property ID is required.' });
    if (!reviewText) return res.status(400).json({ success: false, message: 'Review text cannot be empty.' });

    const ratings = parseRatings(req.body);
    if (ratings.error) return res.status(400).json({ success: false, message: ratings.error });

    const store = readStore();
    const prop = getCollection(store, 'properties').find(p => Number(p.id) === propId);
    if (!prop) return res.status(404).json({ success: false, message: 'Property not found.' });

    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    if (!isAdmin && sameUserId(prop.landlord_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'You cannot review your own property.' });
    }

    const reviews = getCollection(store, 'reviews');
    if (!isAdmin && reviews.some(r => Number(r.property_id) === propId && sameUserId(r.user_id, req.user.id))) {
      return res.status(409).json({
        success: false,
        message: 'You have already submitted a review for this property. Edit or delete your existing review instead.'
      });
    }

    const isSample = Boolean(req.user.is_demo);
    const verifiedTenant = !isSample && hasVerifiedActiveLease(store, req.user, propId);

    const newReview = {
      id: nextId(reviews),
      property_id: propId,
      user_id: isAdmin ? null : req.user.id,
      // Display name derived strictly from authenticated session (no impersonation)
      user_name: req.user.full_name || 'Reviewer',
      user_role: isSample ? 'Sample Review' : (verifiedTenant ? 'Verified Tenant' : 'Community Reviewer'),
      is_sample: isSample,
      verified_tenant: verifiedTenant,
      ...ratings,
      review_text: reviewText,
      created_at: new Date().toISOString()
    };

    reviews.unshift(newReview);
    writeStore(store);

    const updatedReality = calculateRealityStats(reviews.filter(r => Number(r.property_id) === propId));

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

// PUT /api/reviews/:id - Author can edit their own review
router.put('/:id', requireAuth, rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid review ID.' });
    const reviewText = sanitizeString(req.body.review_text, 1500);
    if (!reviewText) return res.status(400).json({ success: false, message: 'Review text cannot be empty.' });

    const ratings = parseRatings(req.body);
    if (ratings.error) return res.status(400).json({ success: false, message: ratings.error });

    const store = readStore();
    const review = getCollection(store, 'reviews').find(r => Number(r.id) === id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (!sameUserId(review.user_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only edit your own review.' });
    }

    Object.assign(review, ratings, {
      review_text: reviewText,
      updated_at: new Date().toISOString()
    });
    writeStore(store);

    const updatedReality = calculateRealityStats(
      getCollection(store, 'reviews').filter(r => Number(r.property_id) === Number(review.property_id))
    );

    res.json({
      success: true,
      message: 'Review updated.',
      data: whitelistReview(review),
      reality_score: updatedReality.reality_score,
      average_rating: updatedReality.average_rating
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to update review.');
  }
});

// DELETE /api/reviews/:id
router.delete('/:id', requireAuth, rejectDemoWrite, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid review ID.' });
    const store = readStore();
    const reviews = getCollection(store, 'reviews');
    const review = reviews.find(r => Number(r.id) === id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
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

// GET /api/reviews/recent - Login-gated to match catalogue privacy
router.get('/recent', requireAuth, (req, res) => {
  try {
    const store = readStore();
    const reviews = getCollection(store, 'reviews').slice(0, 10).map(whitelistReview);
    res.json({ success: true, data: reviews });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load recent reviews.' });
  }
});

module.exports = router;
