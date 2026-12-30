/**
 * NeerThikana - Shared Reality Score & Overall Rating Calculation Helper
 * Single source of truth used by properties, reviews, and admin routes.
 *
 * - reality_score: average of the 5 living-condition category ratings
 *   (Gas Supply, Water Supply, Electricity, Security, Landlord Behavior), 1-5 scale.
 * - average_rating: average of reviewers' overall star ratings (`rating`), 1-5 scale.
 * Both return null when a property has zero reviews (never fabricated).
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
  } catch {
    return [];
  }
}

/**
 * Compute Reality Score and overall star rating stats for an array of reviews.
 * @param {Array} propReviews
 */
function calculateRealityStats(propReviews) {
  const list = Array.isArray(propReviews) ? propReviews : [];
  const count = list.length;
  if (count === 0) {
    return {
      reality_score: null,
      reality_breakdown: null,
      average_rating: null,
      review_count: 0,
      sample_review_count: 0,
      verified_review_count: 0
    };
  }

  const sums = { gas: 0, water: 0, electricity: 0, security: 0, landlord: 0 };
  let totalCategorySum = 0;
  let overallStarSum = 0;
  let sampleCount = 0;
  let verifiedCount = 0;

  list.forEach(r => {
    const star = clampStar(r.rating, 4);
    overallStarSum += star;
    CATEGORIES.forEach(({ key, field }) => {
      const val = clampStar(r[field], star);
      sums[key] += val;
      totalCategorySum += val;
    });
    if (r.is_sample === true) sampleCount += 1;
    if (r.verified_tenant === true && r.is_sample !== true) verifiedCount += 1;
  });

  const breakdown = {};
  CATEGORIES.forEach(({ key }) => {
    breakdown[key] = parseFloat((sums[key] / count).toFixed(1));
  });

  const realityScore = parseFloat((totalCategorySum / (count * CATEGORIES.length)).toFixed(1));
  const averageRating = parseFloat((overallStarSum / count).toFixed(1));

  return {
    reality_score: realityScore,
    reality_breakdown: breakdown,
    average_rating: averageRating,
    review_count: count,
    sample_review_count: sampleCount,
    verified_review_count: verifiedCount
  };
}

function getAllRealityStatsMap(reviewsInput = null) {
  const reviews = Array.isArray(reviewsInput) ? reviewsInput : readReviewsFromStore();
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

function getPropertyRealityStats(propertyId, reviewsInput = null) {
  const pid = Number(propertyId);
  const reviews = (Array.isArray(reviewsInput) ? reviewsInput : readReviewsFromStore())
    .filter(r => Number(r.property_id) === pid);
  return calculateRealityStats(reviews);
}

/**
 * Compute platform-wide Reality & star rating averages across all reviews.
 */
function getPlatformReviewSummary(reviewsInput = null, validPropertyIds = null) {
  const allReviews = Array.isArray(reviewsInput) ? reviewsInput : readReviewsFromStore();
  const reviews = validPropertyIds
    ? allReviews.filter(r => validPropertyIds.has(Number(r.property_id)))
    : allReviews;

  const overall = calculateRealityStats(reviews);
  const map = getAllRealityStatsMap(reviews);
  return {
    total_reviews: overall.review_count,
    sample_reviews: overall.sample_review_count,
    verified_reviews: overall.verified_review_count,
    scored_properties: map.size,
    average_reality_score: overall.reality_score,
    average_overall_rating: overall.average_rating
  };
}

module.exports = {
  CATEGORIES,
  clampStar,
  calculateRealityStats,
  getAllRealityStatsMap,
  getPropertyRealityStats,
  getPlatformReviewSummary
};
