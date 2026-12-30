/**
 * NeerThikana - DMP Tenant-Information Form API Routes
 * - Strictly authenticated; sensitive citizen PII (NID, addresses, family).
 * - Never grants arbitrary landlord access from client-supplied landlord_id!
 * - Enforces plan monthly quota (Free Starter: 1/mo; Pro/Enterprise: unlimited)
 * - Validates NID, phone, date of birth, marital status, and religion explicitly (no silent defaults)
 */
const express = require('express');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidDateString,
  isValidEmail,
  isValidBdPhone,
  isValidNid,
  isValidEnum,
  sameUserId,
  createRateLimiter
} = require('../utils/security');
const { getUserPlan, countDmpFormsThisMonth } = require('../utils/planLimits');

const ALLOWED_MARITAL = new Set(['Married', 'Single', 'Divorced', 'Widowed']);
const ALLOWED_RELIGION = new Set(['Islam', 'Hinduism', 'Christianity', 'Buddhism', 'Others']);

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
  if (sameUserId(record.owner_user_id, user.id)) return true;
  if (sameUserId(record.landlord_id, user.id)) return true;
  return false;
}

function resolveAuthorizedLandlordId(store, user, propertyId) {
  if (!propertyId) return null;
  const prop = getCollection(store, 'properties').find(p => Number(p.id) === propertyId);
  if (!prop) return null;

  // Only link the landlord if there is an existing authorized lease, conversation, or accepted visit
  const hasLease = getCollection(store, 'lease_agreements').some(l =>
    Number(l.property_id) === propertyId && sameUserId(l.tenant_id, user.id) && l.status === 'active'
  );
  const hasConv = getCollection(store, 'conversations').some(c =>
    Number(c.property_id) === propertyId && sameUserId(c.tenant_id, user.id)
  );
  const hasVisit = getCollection(store, 'visit_appointments').some(a =>
    Number(a.property_id) === propertyId && sameUserId(a.tenant_id, user.id) && (a.status === 'accepted' || a.status === 'completed')
  );
  return (hasLease || hasConv || hasVisit) ? prop.landlord_id : null;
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

// POST /api/dmp/submit
router.post('/submit', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const formData = req.body || {};
    const store = readStore();

    if (!isAdminUser(req.user)) {
      const plan = getUserPlan(store, req.user);
      const usedThisMonth = countDmpFormsThisMonth(store, req.user.id);
      if (plan.dmp_monthly_limit !== null && usedThisMonth >= plan.dmp_monthly_limit) {
        return res.status(403).json({
          success: false,
          code: 'PLAN_LIMIT_REACHED',
          message: `Your ${plan.name} plan allows ${plan.dmp_monthly_limit} printable DMP tenant-information form per month (${usedThisMonth} used).`
        });
      }
    }

    const tenantName = sanitizeString(formData.tenant_name, 120);
    const nidNumber = sanitizeString(formData.nid_number, 30);
    const phone = sanitizeString(formData.phone, 25);
    const maritalStatus = sanitizeString(formData.marital_status, 30);
    const religion = sanitizeString(formData.religion, 30);

    if (!tenantName) {
      return res.status(400).json({ success: false, message: 'Tenant full name is required.' });
    }
    if (!isValidNid(nidNumber)) {
      return res.status(400).json({ success: false, message: 'Valid NID number (10, 13, or 17 digits) is required.' });
    }
    if (!isValidBdPhone(phone)) {
      return res.status(400).json({ success: false, message: 'Valid 11-digit Bangladeshi mobile number is required.' });
    }
    if (!isValidEnum(maritalStatus, ALLOWED_MARITAL)) {
      return res.status(400).json({ success: false, message: 'Please explicitly select marital status.' });
    }
    if (!isValidEnum(religion, ALLOWED_RELIGION)) {
      return res.status(400).json({ success: false, message: 'Please explicitly select religion.' });
    }

    const email = sanitizeString(formData.email, 120);
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    const dob = sanitizeString(formData.dob, 20);
    if (dob && !isValidDateString(dob)) {
      return res.status(400).json({ success: false, message: 'Date of birth must be in YYYY-MM-DD format.' });
    }

    // Never grant arbitrary landlord access via client-supplied landlord_id
    const linkedPropId = formData.property_id ? parsePositiveInt(formData.property_id) : null;
    const authorizedLandlordId = linkedPropId ? resolveAuthorizedLandlordId(store, req.user, linkedPropId) : null;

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
      owner_user_id: isAdminUser(req.user) ? null : req.user.id,
      property_id: linkedPropId || null,
      landlord_id: authorizedLandlordId,
      tenant_name: tenantName,
      father_name: sanitizeString(formData.father_name, 120),
      mother_name: sanitizeString(formData.mother_name, 120),
      dob,
      marital_status: maritalStatus,
      religion,
      nid_number: nidNumber.replace(/\D/g, ''),
      passport_number: sanitizeString(formData.passport_number, 30),
      phone,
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
        district: sanitizeString(formData.rent_district, 80),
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
      message: 'Printable DMP tenant-information form saved.',
      data: serializeDmpSummary(newRecord)
    });
  } catch (err) {
    return handleWriteError(res, err, 'Server error saving DMP form.');
  }
});

// GET /api/dmp/:id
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
      return res.status(404).json({ success: false, message: 'DMP record not found.' });
    }

    if (!canAccessDmpRecord(req.user, form)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this DMP record.' });
    }

    res.json({ success: true, data: form });
  } catch {
    res.status(500).json({ success: false, message: 'Server error loading DMP form.' });
  }
});

// GET /api/dmp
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
