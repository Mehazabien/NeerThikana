/**
 * NeerThikana - Shared Reality Score Calculation Helper
 * Computes overall Reality Score (1 decimal) and 5-category averages from tenant reviews.
 */
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

const CATEGORIES = [
  { key: 'gas', field: 'gas_rating' },
  { key: 'water', field: 'water_rating' },
  { key: 'electricity', field: 'electricity_rating' },
  { key: 'security', field: 'security_rating' },
  { key: 'landlord', field: 'landlord_rating' }
];

function clampStar(val, fallback = 4) {
  const num = Number(val);
  if (isNaN(num) || num < 1 || num > 5) return fallback;
  return Math.round(num);
}

function readReviewsFromStore() {
  try {
    const raw = fs.readFileSync(storePath, 'utf8');
    const store = JSON.parse(raw);
    return Array.isArray(store.reviews) ? store.reviews : [];
  } catch (err) {
    console.error('Error reading reviews from store:', err);
    return [];
  }
}

/**
 * Compute Reality Score stats for an array of reviews belonging to one property.
 * @param {Array} propReviews
 * @returns {{ reality_score: number|null, reality_breakdown: object|null, review_count: number }}
 */
function calculateRealityStats(propReviews) {
  const count = Array.isArray(propReviews) ? propReviews.length : 0;
  if (count === 0) {
    return {
      reality_score: null,
      reality_breakdown: null,
      review_count: 0
    };
  }

  const sums = { gas: 0, water: 0, electricity: 0, security: 0, landlord: 0 };
  let totalCategorySum = 0;

  propReviews.forEach(r => {
    const fallback = clampStar(r.rating, 4);
    CATEGORIES.forEach(({ key, field }) => {
      const val = clampStar(r[field], fallback);
      sums[key] += val;
      totalCategorySum += val;
    });
  });

  const breakdown = {};
  CATEGORIES.forEach(({ key }) => {
    breakdown[key] = parseFloat((sums[key] / count).toFixed(1));
  });

  const realityScore = parseFloat((totalCategorySum / (count * CATEGORIES.length)).toFixed(1));

  return {
    reality_score: realityScore,
    reality_breakdown: breakdown,
    review_count: count
  };
}

/**
 * Build a Map<property_id, realityStats> across all reviews in store.json.
 */
function getAllRealityStatsMap() {
  const reviews = readReviewsFromStore();
  const grouped = new Map();

  reviews.forEach(r => {
    const pid = Number(r.property_id);
    if (!grouped.has(pid)) grouped.set(pid, []);
    grouped.get(pid).push(r);
  });

  const statsMap = new Map();
  grouped.forEach((propReviews, pid) => {
    statsMap.set(pid, calculateRealityStats(propReviews));
  });

  return statsMap;
}

/**
 * Get Reality Score stats for a single property_id.
 */
function getPropertyRealityStats(propertyId) {
  const pid = Number(propertyId);
  const reviews = readReviewsFromStore().filter(r => Number(r.property_id) === pid);
  return calculateRealityStats(reviews);
}

module.exports = {
  CATEGORIES,
  clampStar,
  calculateRealityStats,
  getAllRealityStatsMap,
  getPropertyRealityStats
};
