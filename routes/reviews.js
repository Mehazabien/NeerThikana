/**
 * NeerThikana - Reviews & Reality Score API Routes
 * Implements Tenant reviews with 5 living-condition category ratings:
 * Gas Supply, Water Supply, Electricity (load-shedding), Security, Landlord Behavior
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { calculateRealityStats, clampStar } = require('../utils/realityScore');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

function getStore() {
  return JSON.parse(fs.readFileSync(storePath, 'utf8'));
}

function saveStore(data) {
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/reviews/property/:id - Fetch reviews, rating breakdown, and Reality Score
router.get('/property/:id', (req, res) => {
  try {
    const propId = parseInt(req.params.id, 10);
    const store = getStore();
    const reviews = (store.reviews || [])
      .filter(r => Number(r.property_id) === propId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const total = reviews.length;
    let avg = 0;
    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    if (total > 0) {
      const sum = reviews.reduce((acc, r) => {
        const star = clampStar(r.rating, 4);
        breakdown[star] = (breakdown[star] || 0) + 1;
        return acc + Number(r.rating || star);
      }, 0);
      avg = parseFloat((sum / total).toFixed(1));
    }

    const reality = calculateRealityStats(reviews);

    res.json({
      success: true,
      data: {
        property_id: propId,
        average_rating: avg,
        total_reviews: total,
        rating_breakdown: breakdown,
        reality_score: reality.reality_score,
        reality_breakdown: reality.reality_breakdown,
        reviews
      }
    });
  } catch (err) {
    console.error('Error fetching property reviews:', err);
    res.status(500).json({ success: false, message: 'Failed to load reviews' });
  }
});

// POST /api/reviews - Submit a tenant review with 5 living-condition category ratings
router.post('/', (req, res) => {
  try {
    const {
      property_id,
      user_name,
      rating,
      review_text,
      gas_rating,
      water_rating,
      electricity_rating,
      security_rating,
      landlord_rating
    } = req.body;

    if (!property_id) {
      return res.status(400).json({ success: false, message: 'Property ID is required' });
    }
    if (!review_text || !review_text.trim()) {
      return res.status(400).json({ success: false, message: 'Review text cannot be empty' });
    }

    const parsedCats = {
      gas_rating: gas_rating !== undefined ? parseInt(gas_rating, 10) : null,
      water_rating: water_rating !== undefined ? parseInt(water_rating, 10) : null,
      electricity_rating: electricity_rating !== undefined ? parseInt(electricity_rating, 10) : null,
      security_rating: security_rating !== undefined ? parseInt(security_rating, 10) : null,
      landlord_rating: landlord_rating !== undefined ? parseInt(landlord_rating, 10) : null
    };

    const hasAllCats = Object.values(parsedCats).every(v => Number.isInteger(v) && v >= 1 && v <= 5);
    const hasAnyInvalidCat = Object.values(parsedCats).some(v => v !== null && (!Number.isInteger(v) || v < 1 || v > 5));

    if (hasAnyInvalidCat) {
      return res.status(400).json({ success: false, message: 'Each category rating must be an integer between 1 and 5' });
    }

    let starRating = rating !== undefined ? parseInt(rating, 10) : null;
    if (starRating === null && hasAllCats) {
      const catSum = parsedCats.gas_rating + parsedCats.water_rating + parsedCats.electricity_rating + parsedCats.security_rating + parsedCats.landlord_rating;
      starRating = Math.round(catSum / 5);
    }

    if (!starRating || starRating < 1 || starRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5' });
    }

    const finalGas = parsedCats.gas_rating || starRating;
    const finalWater = parsedCats.water_rating || starRating;
    const finalElec = parsedCats.electricity_rating || starRating;
    const finalSec = parsedCats.security_rating || starRating;
    const finalLandlord = parsedCats.landlord_rating || starRating;

    const store = getStore();
    if (!store.reviews) store.reviews = [];

    const newId = store.reviews.length > 0 ? Math.max(...store.reviews.map(r => r.id)) + 1 : 1;

    const newReview = {
      id: newId,
      property_id: parseInt(property_id, 10),
      user_name: (user_name || '').trim() || 'Verified Tenant',
      user_role: 'Verified Tenant',
      rating: starRating,
      gas_rating: finalGas,
      water_rating: finalWater,
      electricity_rating: finalElec,
      security_rating: finalSec,
      landlord_rating: finalLandlord,
      review_text: review_text.trim(),
      created_at: new Date().toISOString()
    };

    store.reviews.unshift(newReview);
    saveStore(store);

    const propReviews = store.reviews.filter(r => Number(r.property_id) === newReview.property_id);
    const updatedReality = calculateRealityStats(propReviews);

    res.status(201).json({
      success: true,
      message: 'Review posted successfully',
      data: newReview,
      reality_score: updatedReality.reality_score,
      reality_breakdown: updatedReality.reality_breakdown,
      review_count: updatedReality.review_count
    });
  } catch (err) {
    console.error('Error submitting review:', err);
    res.status(500).json({ success: false, message: 'Failed to submit review' });
  }
});

// GET /api/reviews/recent - Recent reviews platform-wide
router.get('/recent', (req, res) => {
  try {
    const store = getStore();
    const reviews = (store.reviews || []).slice(0, 10);
    res.json({ success: true, data: reviews });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load recent reviews' });
  }
});

module.exports = router;
