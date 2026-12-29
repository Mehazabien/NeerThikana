/**
 * NeerThikana - DMP Police Verification Form API Routes
 * Strictly authenticated; highly sensitive citizen PII (NID, addresses, family).
 * Only the submitting tenant, associated landlord (by explicit landlord_id), or admin may access a record.
 * Never falls back to fabricated sample PII on unknown IDs.
 */
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidDateString,
  isValidEmail,
  createRateLimiter
} = require('../utils/security');

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 10,
  message: 'Too many form submissions. Please wait a moment.'
});

router.use(requireAuth);

function isAdminUser(user) {
  return user && user.role === 'admin' && !user.is_demo;
}

function canAccessDmpRecord(user, record) {
  if (isAdminUser(user)) return true;
  const uid = Number(user.id);
  if (record.owner_user_id !== undefined && Number(record.owner_user_id) === uid) return true;
  if (record.landlord_id !== undefined && Number(record.landlord_id) === uid) return true;
  return false;
}

function serializeDmpSummary(f) {
  return {
    id: Number(f.id),
    ref_code: f.ref_code,
    tenant_name: f.tenant_name || '',
    rented_thana: (f.rented_address && f.rented_address.thana) || '',
    rented_district: (f.rented_address && f.rented_address.district) || '',
    created_at: f.created_at
  };
}

// POST /api/dmp/submit - Save tenant police verification form owned by req.user.id
router.post('/submit', writeLimiter, (req, res) => {
  try {
    const formData = req.body || {};
    const tenantName = sanitizeString(formData.tenant_name, 120);
    if (!tenantName) {
      return res.status(400).json({ success: false, message: 'Tenant full name is required.' });
    }

    const email = sanitizeString(formData.email, 120);
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    const dob = sanitizeString(formData.dob, 20);
    if (dob && !isValidDateString(dob)) {
      return res.status(400).json({ success: false, message: 'Date of birth must be in YYYY-MM-DD format.' });
    }

    const store = readStore();
    const forms = getCollection(store, 'dmp_forms');
    const newId = nextId(forms);
    const refCode = `DMP-CIMS-2026-${String(newId).padStart(4, '0')}`;

    const rawMembers = Array.isArray(formData.family_members) ? formData.family_members.slice(0, 20) : [];
    const familyMembers = rawMembers
      .map(m => ({
        name: sanitizeString(m && m.name, 100),
        age: sanitizeString(m && m.age, 10),
        relation: sanitizeString(m && m.relation, 50),
        occupation: sanitizeString(m && m.occupation, 100),
        phone: sanitizeString(m && m.phone, 25)
      }))
      .filter(m => m.name);

    const newRecord = {
      id: newId,
      ref_code: refCode,
      owner_user_id: isAdminUser(req.user) ? null : Number(req.user.id),
      landlord_id: formData.landlord_id ? (parsePositiveInt(formData.landlord_id) || null) : null,
      tenant_name: tenantName,
      father_name: sanitizeString(formData.father_name, 120),
      mother_name: sanitizeString(formData.mother_name, 120),
      dob,
      marital_status: sanitizeString(formData.marital_status, 30) || 'Married',
      religion: sanitizeString(formData.religion, 30) || 'Islam',
      nid_number: sanitizeString(formData.nid_number, 30),
      passport_number: sanitizeString(formData.passport_number, 30),
      phone: sanitizeString(formData.phone, 25),
      email,
      occupation: sanitizeString(formData.occupation, 120),
      workplace_address: sanitizeString(formData.workplace_address, 250),
      permanent_address: {
        village_road: sanitizeString(formData.perm_village, 180),
        post_office: sanitizeString(formData.perm_post, 80),
        thana: sanitizeString(formData.perm_thana, 80),
        district: sanitizeString(formData.perm_district, 80)
      },
      rented_address: {
        flat_floor: sanitizeString(formData.rent_flat, 80),
        holding_no: sanitizeString(formData.rent_holding, 80),
        road_block: sanitizeString(formData.rent_road, 120),
        thana: sanitizeString(formData.rent_thana, 80),
        district: sanitizeString(formData.rent_district, 80) || 'Dhaka',
        landlord_name: sanitizeString(formData.landlord_name, 120),
        landlord_phone: sanitizeString(formData.landlord_phone, 25)
      },
      emergency_contact: {
        name: sanitizeString(formData.emg_name, 120),
        relation: sanitizeString(formData.emg_relation, 50),
        address: sanitizeString(formData.emg_address, 200),
        phone: sanitizeString(formData.emg_phone, 25)
      },
      family_members: familyMembers,
      housemaid: {
        name: sanitizeString(formData.maid_name, 120),
        nid: sanitizeString(formData.maid_nid, 30),
        phone: sanitizeString(formData.maid_phone, 25),
        address: sanitizeString(formData.maid_address, 200)
      },
      driver: {
        name: sanitizeString(formData.driver_name, 120),
        nid: sanitizeString(formData.driver_nid, 30),
        phone: sanitizeString(formData.driver_phone, 25),
        license: sanitizeString(formData.driver_license, 40)
      },
      previous_landlord: {
        name: sanitizeString(formData.prev_landlord_name, 120),
        phone: sanitizeString(formData.prev_landlord_phone, 25),
        address: sanitizeString(formData.prev_landlord_address, 200)
      },
      created_at: new Date().toISOString()
    };

    forms.unshift(newRecord);
    writeStore(store);

    res.status(201).json({
      success: true,
      message: 'DMP Police Verification Form generated successfully.',
      data: serializeDmpSummary(newRecord)
    });
  } catch {
    res.status(500).json({ success: false, message: 'Server error saving DMP verification form.' });
  }
});

// GET /api/dmp/:id - Fetch single DMP form (owner, linked landlord, or admin only)
router.get('/:id', (req, res) => {
  try {
    const store = readStore();
    const forms = getCollection(store, 'dmp_forms');
    const idOrRef = sanitizeString(req.params.id, 60);
    const numId = parsePositiveInt(idOrRef);
    const isRef = /^DMP-CIMS-\d{4}-\d{4,}$/i.test(idOrRef);

    if (!numId && !isRef) {
      return res.status(400).json({ success: false, message: 'Invalid DMP form identifier.' });
    }

    const form = forms.find(f =>
      (numId && Number(f.id) === numId) ||
      (isRef && String(f.ref_code || '').toUpperCase() === idOrRef.toUpperCase())
    );

    if (!form) {
      return res.status(404).json({ success: false, message: 'DMP verification record not found.' });
    }

    if (!canAccessDmpRecord(req.user, form)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this verification record.' });
    }

    res.json({ success: true, data: form });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading DMP form.' });
  }
});

// GET /api/dmp - List DMP verification forms scoped to current user (admin sees all)
router.get('/', (req, res) => {
  try {
    const store = readStore();
    const forms = getCollection(store, 'dmp_forms')
      .filter(f => canAccessDmpRecord(req.user, f))
      .map(serializeDmpSummary);

    res.json({ success: true, data: forms });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading records.' });
  }
});

module.exports = router;
