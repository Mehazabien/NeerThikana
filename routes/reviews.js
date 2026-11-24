/**
 * NeerThikana - Reviews & Ratings API Routes
 * Implements Feature: Tenant reviews and 1-5 star ratings for rental homes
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

// GET /api/reviews/property/:id - Fetch reviews and rating breakdown for a property
router.get('/property/:id', (req, res) => {
  try {
    const propId = parseInt(req.params.id, 10);
    const store = getStore();
    const reviews = (store.reviews || [])
      .filter(r => r.property_id === propId)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    const total = reviews.length;
    let avg = 0;
    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    if (total > 0) {
      const sum = reviews.reduce((acc, r) => {
        const star = Math.max(1, Math.min(5, Math.round(r.rating || 5)));
        breakdown[star] = (breakdown[star] || 0) + 1;
        return acc + Number(r.rating || 5);
      }, 0);
      avg = parseFloat((sum / total).toFixed(1));
    }

    res.json({
      success: true,
      data: {
        property_id: propId,
        average_rating: avg,
        total_reviews: total,
        rating_breakdown: breakdown,
        reviews
      }
    });
  } catch (err) {
    console.error('Error fetching property reviews:', err);
    res.status(500).json({ success: false, message: 'Failed to load reviews' });
  }
});

// POST /api/reviews - Submit a tenant review
router.post('/', (req, res) => {
  try {
    const { property_id, user_name, rating, review_text } = req.body;

    if (!property_id) {
      return res.status(400).json({ success: false, message: 'Property ID is required' });
    }
    const starRating = parseInt(rating, 10);
    if (!starRating || starRating < 1 || starRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be an integer between 1 and 5' });
    }
    if (!review_text || !review_text.trim()) {
      return res.status(400).json({ success: false, message: 'Review text cannot be empty' });
    }

    const store = getStore();
    if (!store.reviews) store.reviews = [];

    const newId = store.reviews.length > 0 ? Math.max(...store.reviews.map(r => r.id)) + 1 : 1;

    const newReview = {
      id: newId,
      property_id: parseInt(property_id, 10),
      user_name: (user_name || '').trim() || 'Verified Tenant',
      user_role: 'Verified Tenant',
      rating: starRating,
      review_text: review_text.trim(),
      created_at: new Date().toISOString()
    };

    store.reviews.unshift(newReview);
    saveStore(store);

    res.status(201).json({
      success: true,
      message: 'Review posted successfully',
      data: newReview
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
