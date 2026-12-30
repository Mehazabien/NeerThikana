/**
 * NeerThikana - Digital Lease Agreements API Routes
 * - Rejects end_date <= start_date
 * - Does NOT trust client-supplied tenant_id to grant access or verified-tenant status
 * - Tenant consent via POST /api/leases/:id/accept binds tenant_id & activates lease
 */
const express = require('express');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  parseNumberInRange,
  parseIntInRange,
  sanitizeString,
  isValidEnum,
  isValidDateString,
  isValidNid,
  normalizePhone,
  maskNid,
  sameUserId,
  createRateLimiter
} = require('../utils/security');

const ALLOWED_STATUSES = new Set(['draft', 'sent', 'active', 'terminated']);

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: 'Too many lease requests. Please wait a moment.'
});

router.use(requireAuth);

function isAdminUser(user) {
  return user && user.role === 'admin' && !user.is_demo;
}

function isLeaseParticipant(user, lease) {
  if (isAdminUser(user)) return true;
  return sameUserId(lease.landlord_id, user.id) || sameUserId(lease.tenant_id, user.id);
}

// GET /api/leases
router.get('/', (req, res) => {
  try {
    const store = readStore();
    const leases = getCollection(store, 'lease_agreements');
    const properties = getCollection(store, 'properties');

    const scoped = leases.filter(l => isLeaseParticipant(req.user, l));

    const result = scoped.map(l => {
      const prop = properties.find(p => Number(p.id) === Number(l.property_id)) || {};
      return {
        id: Number(l.id),
        agreement_number: l.agreement_number,
        property_id: Number(l.property_id),
        property_title: prop.title || 'Rental Flat',
        property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
        property_address: prop.area_address || '',
        landlord_id: l.landlord_id,
        landlord_name: l.landlord_name || 'Landlord',
        tenant_id: l.tenant_id || null,
        tenant_name: l.tenant_name || 'Tenant',
        tenant_phone: l.tenant_phone || '',
        tenant_accepted: Boolean(l.tenant_accepted),
        start_date: l.start_date,
        end_date: l.end_date,
        monthly_rent: Number(l.monthly_rent || 0),
        service_charge: Number(l.service_charge || 0),
        advance_amount: Number(l.advance_amount || 0),
        advance_deposit_months: Number(l.advance_deposit_months || 2),
        status: l.status || 'draft',
        created_at: l.created_at
      };
    });

    result.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    res.json({ success: true, count: result.length, data: result });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch lease agreements.' });
  }
});

// GET /api/leases/:id
router.get('/:id', (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid lease ID.' });

    const store = readStore();
    const lease = getCollection(store, 'lease_agreements').find(l => Number(l.id) === id);
    if (!lease) return res.status(404).json({ success: false, message: 'Lease agreement not found.' });
    if (!isLeaseParticipant(req.user, lease)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this lease agreement.' });
    }

    const prop = getCollection(store, 'properties').find(p => Number(p.id) === Number(lease.property_id)) || {};
    const cost = getCollection(store, 'property_costs').find(c => Number(c.property_id) === Number(lease.property_id)) || {};
    const users = getCollection(store, 'users');
    const landlord = users.find(u => sameUserId(u.id, lease.landlord_id)) || {};
    const tenant = users.find(u => sameUserId(u.id, lease.tenant_id)) || {};

    const admin = isAdminUser(req.user);
    const uid = admin ? null : req.user.id;

    res.json({
      success: true,
      data: {
        id: Number(lease.id),
        agreement_number: lease.agreement_number,
        property_id: Number(lease.property_id),
        start_date: lease.start_date,
        end_date: lease.end_date,
        notice_period_days: Number(lease.notice_period_days || 60),
        payment_due_day: Number(lease.payment_due_day || 7),
        special_terms: lease.special_terms || '',
        tenant_accepted: Boolean(lease.tenant_accepted),
        status: lease.status || 'draft',
        created_at: lease.created_at,
        property: {
          id: Number(prop.id || lease.property_id),
          title: prop.title || 'Residential Flat',
          category: prop.category || 'family',
          district: prop.district || 'Dhaka',
          thana: prop.thana || '',
          area_address: prop.area_address || '',
          size_sqft: Number(prop.size_sqft || 0),
          bedrooms: Number(prop.bedrooms || 0),
          bathrooms: Number(prop.bathrooms || 0),
          balconies: Number(prop.balconies || 0),
          floor_number: Number(prop.floor_number || 0),
          gas_type: prop.gas_type || 'titas_line',
          water_supply: prop.water_supply || 'wasa_24_7',
          electricity_type: prop.electricity_type || 'prepaid'
        },
        costs: {
          base_rent: Number(lease.monthly_rent || cost.base_rent || 0),
          service_charge: Number(lease.service_charge || cost.service_charge || 0),
          advance_amount: Number(lease.advance_amount || (Number(cost.base_rent || 0) * 2)),
          advance_deposit_months: Number(lease.advance_deposit_months || 2)
        },
        landlord: {
          name: lease.landlord_name || landlord.full_name || 'Landlord',
          phone: lease.landlord_phone || landlord.phone || '',
          nid: (admin || sameUserId(lease.landlord_id, uid)) ? (lease.landlord_nid || '') : maskNid(lease.landlord_nid)
        },
        tenant: {
          name: lease.tenant_name || tenant.full_name || 'Tenant',
          phone: lease.tenant_phone || tenant.phone || '',
          nid: (admin || sameUserId(lease.tenant_id, uid)) ? (lease.tenant_nid || '') : maskNid(lease.tenant_nid)
        }
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load lease document.' });
  }
});

// POST /api/leases - Draft a new agreement (owning landlord or admin; NO client-supplied tenant_id grant)
router.post('/', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const admin = isAdminUser(req.user);
    if (!admin && req.user.role !== 'landlord') {
      return res.status(403).json({ success: false, message: 'Only landlords or administrators can draft lease agreements.' });
    }

    const propId = parsePositiveInt(req.body.property_id);
    const tenantName = sanitizeString(req.body.tenant_name, 120);
    const startDate = sanitizeString(req.body.start_date, 20);
    const endDate = sanitizeString(req.body.end_date, 20);
    const monthlyRent = parseNumberInRange(req.body.monthly_rent, 1, 10000000, null);
    const tenantNid = sanitizeString(req.body.tenant_nid, 30);
    const landlordNid = sanitizeString(req.body.landlord_nid, 30);

    if (!propId || !tenantName || monthlyRent === null || !isValidDateString(startDate) || !isValidDateString(endDate)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid Property, Tenant Name, Monthly Rent, Start Date, and End Date.'
      });
    }
    if (endDate <= startDate) {
      return res.status(400).json({
        success: false,
        message: 'End date must be after start date.'
      });
    }
    if (tenantNid && !isValidNid(tenantNid)) {
      return res.status(400).json({ success: false, message: 'Tenant NID must be 10, 13, or 17 digits if provided.' });
    }
    if (landlordNid && !isValidNid(landlordNid)) {
      return res.status(400).json({ success: false, message: 'Landlord NID must be 10, 13, or 17 digits if provided.' });
    }

    const store = readStore();
    const prop = getCollection(store, 'properties').find(p => Number(p.id) === propId);
    if (!prop) return res.status(404).json({ success: false, message: 'Property not found.' });
    if (!admin && !sameUserId(prop.landlord_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only create leases for your own properties.' });
    }

    const leases = getCollection(store, 'lease_agreements');
    const newId = nextId(leases);
    const agreementNumber = `NT-LEASE-${new Date().getFullYear()}-${String(newId).padStart(3, '0')}`;

    const newLease = {
      id: newId,
      agreement_number: agreementNumber,
      property_id: propId,
      landlord_id: prop.landlord_id,
      landlord_name: sanitizeString(req.body.landlord_name, 120) || req.user.full_name || 'Landlord',
      landlord_phone: sanitizeString(req.body.landlord_phone, 20) || req.user.phone || '',
      landlord_nid: landlordNid ? landlordNid.replace(/\D/g, '') : '',
      // Tenant binding requires explicit tenant consent via /accept — never trust client tenant_id!
      tenant_id: null,
      tenant_accepted: false,
      tenant_name: tenantName,
      tenant_phone: sanitizeString(req.body.tenant_phone, 20),
      tenant_nid: tenantNid ? tenantNid.replace(/\D/g, '') : '',
      start_date: startDate,
      end_date: endDate,
      monthly_rent: monthlyRent,
      service_charge: parseNumberInRange(req.body.service_charge, 0, 1000000, 0),
      advance_amount: parseNumberInRange(req.body.advance_amount, 0, 50000000, monthlyRent * 2),
      advance_deposit_months: 2,
      notice_period_days: parseIntInRange(req.body.notice_period_days, 0, 365, 60),
      payment_due_day: parseIntInRange(req.body.payment_due_day, 1, 28, 7),
      special_terms: sanitizeString(req.body.special_terms, 3000) ||
        '1. Rent payable by the 7th of every month.\n2. 60 days written notice prior to departure.\n3. Strictly residential usage.',
      status: 'draft',
      created_at: new Date().toISOString()
    };

    leases.unshift(newLease);
    writeStore(store);

    res.status(201).json({
      success: true,
      message: 'Digital Tenancy Agreement draft created. Tenant must accept before it becomes active.',
      data: {
        id: newLease.id,
        agreement_number: newLease.agreement_number,
        property_id: newLease.property_id,
        tenant_accepted: false,
        status: newLease.status,
        created_at: newLease.created_at
      }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to create agreement.');
  }
});

// POST /api/leases/:id/accept - Tenant consent to bind their own account & activate lease
router.post('/:id/accept', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, message: 'Invalid lease ID.' });
    if (req.user.is_demo || req.user.role !== 'tenant') {
      return res.status(403).json({ success: false, message: 'Only a non-demo tenant account can accept a lease agreement.' });
    }

    const store = readStore();
    const lease = getCollection(store, 'lease_agreements').find(l => Number(l.id) === id);
    if (!lease) return res.status(404).json({ success: false, message: 'Lease agreement not found.' });
    if (lease.tenant_accepted) {
      return res.status(409).json({ success: false, message: 'This lease agreement has already been accepted.' });
    }

    const userPhone = normalizePhone(req.user.phone || '');
    const leasePhone = normalizePhone(lease.tenant_phone || '');
    if (!userPhone || !leasePhone || userPhone !== leasePhone) {
      return res.status(403).json({ success: false, message: 'Your account phone number does not match the invited tenant on this lease.' });
    }

    lease.tenant_id = req.user.id;
    lease.tenant_accepted = true;
    lease.accepted_at = new Date().toISOString();
    lease.status = 'active';
    writeStore(store);

    res.json({ success: true, message: 'Lease agreement accepted and activated.', status: lease.status });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to accept lease agreement.');
  }
});

// PATCH /api/leases/:id/status
router.patch('/:id/status', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const status = sanitizeString(req.body.status, 20).toLowerCase();
    if (!id || !isValidEnum(status, ALLOWED_STATUSES)) {
      return res.status(400).json({ success: false, message: 'Invalid lease ID or status.' });
    }

    const store = readStore();
    const lease = getCollection(store, 'lease_agreements').find(l => Number(l.id) === id);
    if (!lease) return res.status(404).json({ success: false, message: 'Lease not found.' });

    const admin = isAdminUser(req.user);
    if (!admin && !sameUserId(lease.landlord_id, req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: only the owning landlord or admin can change lease status.' });
    }
    if (status === 'active' && !lease.tenant_accepted) {
      return res.status(400).json({ success: false, message: 'A lease cannot be marked active until the tenant accepts it.' });
    }

    lease.status = status;
    writeStore(store);

    res.json({ success: true, message: `Agreement status updated to ${status}.`, status });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to update lease status.');
  }
});

module.exports = router;
