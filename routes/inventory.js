/**
 * NeerThikana - Landlord Inventory Management API Routes
 * - Enforces landlord/admin role & strict ownership
 * - Enforces server-side active-listing plan limits (Free: 2, Pro: 10, Enterprise: unlimited)
 * - Validates district (64 districts), floor <= total_floors, costs, dates, and photo URLs
 * - Admin creation requires explicit valid landlord_id (never hardcodes 1)
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { requireRole, rejectDemoWrite } = require('../middleware/auth');
const { readStore, handleWriteError, getCollection } = require('../utils/store');
const {
  sanitizeString,
  parsePositiveInt,
  parseIntInRange,
  parseNumberInRange,
  isValidEnum,
  isValidDateString,
  isSafeHttpUrl,
  whitelistPropertyPublic,
  sameUserId,
  createRateLimiter
} = require('../utils/security');
const {
  BANGLADESH_DISTRICTS,
  getUserPlan,
  countActiveListings
} = require('../utils/planLimits');

const ALLOWED_CATEGORIES = new Set(['family', 'bachelor_male', 'bachelor_female', 'sublet']);
const ALLOWED_GAS_TYPES = new Set(['titas_line', 'lpg_cylinder', 'none']);
const ALLOWED_WATER_TYPES = new Set(['wasa_24_7', 'wasa_scheduled', 'deep_tubewell']);
const ALLOWED_ELEC_TYPES = new Set(['prepaid', 'postpaid']);
const ALLOWED_GEN_TYPES = new Set(['full', 'partial', 'none']);
const ALLOWED_STATUSES = new Set(['available', 'rented', 'inactive']);
const ALLOWED_PHOTO_HOSTS = new Set(['images.unsplash.com']);

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many property changes. Please slow down.'
});

router.use(requireRole('landlord', 'admin'));

function isAllowedPhotoUrl(url) {
  if (!isSafeHttpUrl(url, false)) return false;
  try {
    const parsed = new URL(url);
    return ALLOWED_PHOTO_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

// GET /api/landlord/inventory
router.get('/inventory', async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const ownerId = isAdmin ? null : req.user.id;

    const sql = isAdmin
      ? `SELECT p.*, c.base_rent, c.service_charge, c.est_gas_bill, c.est_water_bill, c.est_electricity_bill, c.total_monthly_cost,
           (SELECT photo_url FROM property_photos ph WHERE ph.property_id = p.id AND ph.is_cover = 1 LIMIT 1) as cover_image
         FROM properties p
         JOIN property_costs c ON p.id = c.property_id
         ORDER BY p.id DESC`
      : `SELECT p.*, c.base_rent, c.service_charge, c.est_gas_bill, c.est_water_bill, c.est_electricity_bill, c.total_monthly_cost,
           (SELECT photo_url FROM property_photos ph WHERE ph.property_id = p.id AND ph.is_cover = 1 LIMIT 1) as cover_image
         FROM properties p
         JOIN property_costs c ON p.id = c.property_id
         WHERE p.landlord_id = ?
         ORDER BY p.id DESC`;

    const properties = await db.query(sql, isAdmin ? [] : [ownerId]);
    const scopedProps = isAdmin
      ? properties
      : properties.filter(p => sameUserId(p.landlord_id, ownerId));

    const stats = {
      total: scopedProps.length,
      available: scopedProps.filter(p => p.status === 'available').length,
      rented: scopedProps.filter(p => p.status === 'rented').length,
      total_monthly_expected_revenue: scopedProps
        .filter(p => p.status === 'rented')
        .reduce((sum, p) => sum + Number(p.base_rent || 0), 0)
    };

    res.json({
      success: true,
      stats,
      data: scopedProps.map(p => whitelistPropertyPublic(p, { includeLandlordPhone: false, includeExactLocation: true }))
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load inventory.' });
  }
});

// POST /api/landlord/properties
router.post('/properties', rejectDemoWrite, writeLimiter, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    const store = readStore();

    let ownerId = req.user.id;
    if (isAdmin) {
      const requestedOwner = parsePositiveInt(req.body.landlord_id);
      if (!requestedOwner) {
        return res.status(400).json({
          success: false,
          message: 'Administrators must explicitly select a valid landlord_id for new listings.'
        });
      }
      const ownerRecord = getCollection(store, 'users').find(u => Number(u.id) === requestedOwner && u.role === 'landlord');
      if (!ownerRecord) {
        return res.status(400).json({ success: false, message: 'Selected landlord_id does not belong to a valid landlord account.' });
      }
      ownerId = ownerRecord.id;
    } else {
      // Enforce subscription listing limit for non-admin landlords
      const plan = getUserPlan(store, req.user);
      const activeCount = countActiveListings(store, req.user.id);
      if (plan.listing_limit !== null && activeCount >= plan.listing_limit) {
        return res.status(403).json({
          success: false,
          code: 'PLAN_LIMIT_REACHED',
          message: `Your ${plan.name} plan allows up to ${plan.listing_limit} active listings (${activeCount} used). Upgrade your plan to add more.`
        });
      }
    }

    const title = sanitizeString(req.body.title, 180);
    const description = sanitizeString(req.body.description, 2000) || 'No description provided.';
    const categoryRaw = sanitizeString(req.body.category, 30).toLowerCase() || 'family';
    const district = sanitizeString(req.body.district, 60);
    const thana = sanitizeString(req.body.thana, 60);
    const areaAddress = sanitizeString(req.body.area_address, 250);
    const baseRent = parseNumberInRange(req.body.base_rent, 1, 10000000, null);

    if (!title || !thana || !areaAddress || baseRent === null) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid Title, Location/Thana, Address, and Base Rent.'
      });
    }
    if (!BANGLADESH_DISTRICTS.has(district)) {
      return res.status(400).json({
        success: false,
        message: 'Please select a valid district from the 64 districts of Bangladesh.'
      });
    }
    if (!isValidEnum(categoryRaw, ALLOWED_CATEGORIES)) {
      return res.status(400).json({ success: false, message: 'Invalid property category.' });
    }

    const gasType = isValidEnum(req.body.gas_type, ALLOWED_GAS_TYPES) ? req.body.gas_type : 'titas_line';
    const waterSupply = isValidEnum(req.body.water_supply, ALLOWED_WATER_TYPES) ? req.body.water_supply : 'wasa_24_7';
    const electricityType = isValidEnum(req.body.electricity_type, ALLOWED_ELEC_TYPES) ? req.body.electricity_type : 'prepaid';
    const generatorBackup = isValidEnum(req.body.generator_backup, ALLOWED_GEN_TYPES) ? req.body.generator_backup : 'partial';

    const rawDate = sanitizeString(req.body.available_from, 20);
    if (rawDate && !isValidDateString(rawDate)) {
      return res.status(400).json({ success: false, message: 'available_from must be in YYYY-MM-DD format.' });
    }
    const availableFrom = rawDate || new Date().toISOString().split('T')[0];

    const sizeSqft = parseIntInRange(req.body.size_sqft, 50, 50000, 1000);
    const bedrooms = parseIntInRange(req.body.bedrooms, 0, 20, 2);
    const bathrooms = parseIntInRange(req.body.bathrooms, 0, 20, 2);
    const balconies = parseIntInRange(req.body.balconies, 0, 20, 1);
    const floorNumber = parseIntInRange(req.body.floor_number, 0, 100, 2);
    const totalFloors = parseIntInRange(req.body.total_floors, 1, 100, 6);

    if (floorNumber > totalFloors) {
      return res.status(400).json({
        success: false,
        message: 'Floor number cannot exceed total building floors.'
      });
    }

    const serviceCharge = parseNumberInRange(req.body.service_charge, 0, 1000000, 0);
    const estGasBill = parseNumberInRange(req.body.est_gas_bill, 0, 500000, 0);
    const estWaterBill = parseNumberInRange(req.body.est_water_bill, 0, 500000, 0);
    const estElecBill = parseNumberInRange(req.body.est_electricity_bill, 0, 500000, 0);
    const advMonths = parseIntInRange(req.body.advance_deposit_months, 0, 24, 2);

    const rawPhotoUrl = sanitizeString(req.body.photo_url, 1000);
    if (rawPhotoUrl && !isAllowedPhotoUrl(rawPhotoUrl)) {
      return res.status(400).json({
        success: false,
        message: 'Photo URL must be an https://images.unsplash.com URL allowed by the site image policy (or leave blank for the default photo).'
      });
    }
    const imageToUse = rawPhotoUrl || 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80';

    const propResult = await db.query(`
      INSERT INTO properties (
        landlord_id, district, title, description, category, thana, area_address,
        size_sqft, bedrooms, bathrooms, balconies, floor_number, total_floors,
        has_lift, gas_type, water_supply, electricity_type, generator_backup,
        bachelor_allowed, status, available_from
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      ownerId,
      district,
      title,
      description,
      categoryRaw,
      thana,
      areaAddress,
      sizeSqft,
      bedrooms,
      bathrooms,
      balconies,
      floorNumber,
      totalFloors,
      req.body.has_lift ? 1 : 0,
      gasType,
      waterSupply,
      electricityType,
      generatorBackup,
      req.body.bachelor_allowed ? 1 : 0,
      'available',
      availableFrom
    ]);

    const propertyId = propResult.insertId;

    await db.query(`
      INSERT INTO property_costs (
        property_id, base_rent, service_charge, est_gas_bill, est_water_bill, est_electricity_bill, advance_deposit_months
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [propertyId, baseRent, serviceCharge, estGasBill, estWaterBill, estElecBill, advMonths]);

    await db.query(`
      INSERT INTO property_photos (property_id, photo_url, is_cover)
      VALUES (?, ?, 1)
    `, [propertyId, imageToUse]);

    const totalCost = baseRent + serviceCharge + estGasBill + estWaterBill + estElecBill;

    res.status(201).json({
      success: true,
      message: 'Property listed successfully in your inventory.',
      data: {
        id: propertyId,
        title,
        district,
        thana,
        total_monthly_cost: totalCost
      }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to create listing.');
  }
});

// PATCH /api/landlord/properties/:id/status
router.patch('/properties/:id/status', rejectDemoWrite, writeLimiter, async (req, res) => {
  try {
    const propId = parsePositiveInt(req.params.id);
    if (!propId) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const status = sanitizeString(req.body.status, 20).toLowerCase();
    if (!isValidEnum(status, ALLOWED_STATUSES)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const rows = await db.query('SELECT * FROM properties WHERE id = ?', [propId]);
    const prop = rows.find(p => Number(p.id) === propId);
    if (!prop) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    if (!isAdmin && !sameUserId(prop.landlord_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not own this property.' });
    }

    await db.query('UPDATE properties SET status = ? WHERE id = ?', [status, propId]);

    res.json({
      success: true,
      message: `Property status updated to "${status}".`,
      status
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to update status.');
  }
});

// DELETE /api/landlord/properties/:id
router.delete('/properties/:id', rejectDemoWrite, writeLimiter, async (req, res) => {
  try {
    const propId = parsePositiveInt(req.params.id);
    if (!propId) {
      return res.status(400).json({ success: false, message: 'Invalid property ID.' });
    }

    const rows = await db.query('SELECT * FROM properties WHERE id = ?', [propId]);
    const prop = rows.find(p => Number(p.id) === propId);
    if (!prop) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const isAdmin = req.user.role === 'admin' && !req.user.is_demo;
    if (!isAdmin && !sameUserId(prop.landlord_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not own this property.' });
    }

    await db.query('DELETE FROM properties WHERE id = ?', [propId]);

    res.json({
      success: true,
      message: 'Property listing removed from inventory successfully.'
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to delete property.');
  }
});

module.exports = router;
