/**
 * NeerThikana - Single Source of Truth for Subscription Plans & Limit Enforcement
 * All plan names, pricing, seats, listing limits, and DMP limits live here.
 */
const { sameUserId } = require('./security');
const { getCollection } = require('./store');

const PLANS = [
  {
    id: 'free',
    name: 'Free Starter',
    price_monthly: 0,
    price_bdt: '৳0',
    listing_limit: 2,
    landlord_seats: 1,
    dmp_monthly_limit: 1,
    duration_days: null,
    dmp_label: '1 printable DMP tenant-information form / month',
    description: 'For individual landlords listing 1–2 rental flats.',
    badge: 'Standard',
    features: [
      'Up to 2 active property listings',
      '1 landlord account seat (team seats planned / display-only)',
      '1 printable DMP tenant-information form / month',
      'Standard search & map visibility',
      'Direct tenant messaging (chat)',
      'Visit appointment calendar & split calculator'
    ],
    is_popular: false
  },
  {
    id: 'pro',
    name: 'Pro Landlord',
    price_monthly: 999,
    price_bdt: '৳999',
    listing_limit: 10,
    landlord_seats: 3,
    dmp_monthly_limit: null,
    duration_days: 30,
    dmp_label: 'Unlimited printable DMP tenant-information forms',
    description: 'For multi-unit apartment owners & mess managers.',
    badge: 'Recommended',
    features: [
      'Up to 10 active property listings',
      'Up to 3 landlord account seats (planned / display-only)',
      'Unlimited printable DMP tenant-information forms',
      'Featured listing promotions (14-day or 30-day search boost)',
      'Digital tenancy agreement templates & PDF print',
      'Priority review queue for listing verification'
    ],
    is_popular: true
  },
  {
    id: 'enterprise',
    name: 'Enterprise Builder',
    price_monthly: 2499,
    price_bdt: '৳2,499',
    listing_limit: null,
    landlord_seats: 10,
    dmp_monthly_limit: null,
    duration_days: 30,
    dmp_label: 'Unlimited printable DMP tenant-information forms + bulk templates',
    description: 'Everything in Pro Landlord, built for agencies & developers.',
    badge: 'Agency',
    features: [
      'Everything included in Pro Landlord',
      'Unlimited property listings nationwide',
      'Up to 10 landlord/team account seats (planned / display-only)',
      'Unlimited printable DMP tenant-information forms + bulk templates',
      'Custom branding on lease agreements (planned)',
      'Dedicated onboarding support'
    ],
    is_popular: false
  }
];

function getPlanByIdOrName(val) {
  const key = String(val || 'free').trim().toLowerCase();
  return PLANS.find(p => p.id === key || p.name.toLowerCase() === key) || PLANS[0];
}

function computeValidUntil(plan, fromDate = new Date()) {
  if (!plan || !plan.duration_days) return null;
  const end = new Date(fromDate.getTime() + plan.duration_days * 24 * 60 * 60 * 1000);
  return end.toISOString();
}

function isPlanExpired(record, nowMs = Date.now()) {
  if (!record) return false;
  const plan = getPlanByIdOrName(record.subscription_plan);
  if (!plan || !plan.duration_days) return false;
  if (!record.plan_valid_until) return true;
  const expiryMs = new Date(record.plan_valid_until).getTime();
  return !Number.isFinite(expiryMs) || expiryMs <= nowMs;
}

function getUserPlan(store, user, nowMs = Date.now()) {
  if (!user) return PLANS[0];
  if (user.role === 'admin' && !user.is_demo) return PLANS[2];
  if (user.is_demo) return PLANS[0];
  const users = getCollection(store, 'users');
  const record = users.find(u => sameUserId(u.id, user.id));
  if (!record) return PLANS[0];
  const plan = getPlanByIdOrName(record.subscription_plan);
  if (plan.duration_days && isPlanExpired(record, nowMs)) {
    return PLANS[0];
  }
  return plan;
}

function isPromotionActive(property, nowMs = Date.now()) {
  if (!property || !Number(property.is_featured)) return false;
  if (property.featured_until) {
    const endMs = new Date(property.featured_until).getTime();
    return Number.isFinite(endMs) && endMs > nowMs;
  }
  if (property.promoted_at) {
    const startMs = new Date(property.promoted_at).getTime();
    if (!Number.isFinite(startMs)) return false;
    return startMs + 14 * 24 * 60 * 60 * 1000 > nowMs;
  }
  // Legacy/manual rows missing both featured_until and promoted_at are treated as inactive
  return false;
}

function countActiveListings(store, userId) {
  const properties = getCollection(store, 'properties');
  return properties.filter(p => sameUserId(p.landlord_id, userId) && p.status !== 'inactive').length;
}

function countDmpFormsThisMonth(store, userId) {
  const forms = getCollection(store, 'dmp_forms');
  const now = new Date();
  const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return forms.filter(f =>
    sameUserId(f.owner_user_id, userId) &&
    typeof f.created_at === 'string' &&
    f.created_at.slice(0, 7) === ym
  ).length;
}

const CHECKOUT_PACKAGES = new Map([
  ['Featured Listing Badge (14 Days)', { id: 'featured', amount: 499, type: 'featured', duration_days: 14, label: 'Featured Listing Badge (14 Days)' }],
  ['Featured Search Placement (30 Days)', { id: 'banner', amount: 899, type: 'featured', duration_days: 30, label: 'Featured Search Placement (30 Days)' }],
  ['Pro Landlord Monthly Subscription', { id: 'pro', amount: 999, type: 'subscription', plan_id: 'pro', duration_days: 30, label: 'Pro Landlord Monthly Subscription' }],
  ['Enterprise Builder Monthly Subscription', { id: 'enterprise', amount: 2499, type: 'subscription', plan_id: 'enterprise', duration_days: 30, label: 'Enterprise Builder Monthly Subscription' }]
]);

const BANGLADESH_DISTRICTS = new Set([
  'Bagerhat', 'Bandarban', 'Barguna', 'Barishal', 'Bhola', 'Bogura',
  'Brahmanbaria', 'Chandpur', 'Chapainawabganj', 'Chattogram', 'Chuadanga',
  "Cox's Bazar", 'Cumilla', 'Dhaka', 'Dinajpur', 'Faridpur', 'Feni',
  'Gaibandha', 'Gazipur', 'Gopalganj', 'Habiganj', 'Jamalpur', 'Jashore',
  'Jhalokati', 'Jhenaidah', 'Joypurhat', 'Khagrachhari', 'Khulna',
  'Kishoreganj', 'Kurigram', 'Kushtia', 'Lakshmipur', 'Lalmonirhat',
  'Madaripur', 'Magura', 'Manikganj', 'Meherpur', 'Moulvibazar',
  'Munshiganj', 'Mymensingh', 'Naogaon', 'Narail', 'Narayanganj',
  'Narsingdi', 'Natore', 'Netrokona', 'Nilphamari', 'Noakhali', 'Pabna',
  'Panchagarh', 'Patuakhali', 'Pirojpur', 'Rajbari', 'Rajshahi',
  'Rangamati', 'Rangpur', 'Satkhira', 'Shariatpur', 'Sherpur',
  'Sirajganj', 'Sunamganj', 'Sylhet', 'Tangail', 'Thakurgaon'
]);

module.exports = {
  PLANS,
  CHECKOUT_PACKAGES,
  BANGLADESH_DISTRICTS,
  getPlanByIdOrName,
  computeValidUntil,
  isPlanExpired,
  getUserPlan,
  isPromotionActive,
  countActiveListings,
  countDmpFormsThisMonth
};
