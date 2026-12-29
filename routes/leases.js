/**
 * NeerThikana - Digital Lease Agreements API Routes
 * Strictly authenticated; only related tenant, landlord, or admin may access a lease record.
 * NIDs and phone numbers are never exposed to unauthorized users.
 */
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  parseNumberInRange,
  parseIntInRange,
  sanitizeString,
  isValidEnum,
  isValidDateString,
  maskNid,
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
  const uid = Number(user.id);
  return Number(lease.landlord_id) === uid || Number(lease.tenant_id) === uid;
}

// GET /api/leases - List only agreements where authenticated user is a party (admin sees all)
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
        landlord_id: Number(l.landlord_id),
        landlord_name: l.landlord_name || 'Landlord',
        tenant_id: Number(l.tenant_id),
        tenant_name: l.tenant_name || 'Tenant',
        tenant_phone: l.tenant_phone || '',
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

    res.json({
      success: true,
      count: result.length,
      data: result
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to fetch lease agreements.' });
  }
});

// GET /api/leases/:id - View full agreement document (related tenant, landlord, or admin only)
router.get('/:id', (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: 'Invalid lease ID.' });
    }

    const store = readStore();
    const leases = getCollection(store, 'lease_agreements');
    const lease = leases.find(l => Number(l.id) === id);
    if (!lease) {
      return res.status(404).json({ success: false, message: 'Lease agreement not found.' });
    }

    if (!isLeaseParticipant(req.user, lease)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this lease agreement.' });
    }

    const properties = getCollection(store, 'properties');
    const costs = getCollection(store, 'property_costs');
    const users = getCollection(store, 'users');

    const prop = properties.find(p => Number(p.id) === Number(lease.property_id)) || {};
    const cost = costs.find(c => Number(c.property_id) === Number(lease.property_id)) || {};
    const landlord = users.find(u => Number(u.id) === Number(lease.landlord_id)) || {};
    const tenant = users.find(u => Number(u.id) === Number(lease.tenant_id)) || {};

    const admin = isAdminUser(req.user);
    const uid = admin ? null : Number(req.user.id);

    const documentData = {
      id: Number(lease.id),
      agreement_number: lease.agreement_number,
      property_id: Number(lease.property_id),
      start_date: lease.start_date,
      end_date: lease.end_date,
      notice_period_days: Number(lease.notice_period_days || 60),
      payment_due_day: Number(lease.payment_due_day || 7),
      special_terms: lease.special_terms || '',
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
        nid: (admin || Number(lease.landlord_id) === uid) ? (lease.landlord_nid || '') : maskNid(lease.landlord_nid)
      },
      tenant: {
        name: lease.tenant_name || tenant.full_name || 'Tenant',
        phone: lease.tenant_phone || tenant.phone || '',
        nid: (admin || Number(lease.tenant_id) === uid) ? (lease.tenant_nid || '') : maskNid(lease.tenant_nid)
      }
    };

    res.json({
      success: true,
      data: documentData
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load lease document.' });
  }
});

// POST /api/leases - Draft a new agreement (owning landlord or admin only)
router.post('/', writeLimiter, (req, res) => {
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

    if (!propId || !tenantName || monthlyRent === null || !isValidDateString(startDate) || !isValidDateString(endDate)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide valid Property, Tenant Name, Monthly Rent, Start Date, and End Date.'
      });
    }

    const store = readStore();
    const properties = getCollection(store, 'properties');
    const leases = getCollection(store, 'lease_agreements');

    const prop = properties.find(p => Number(p.id) === propId);
    if (!prop) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    if (!admin && Number(prop.landlord_id) !== Number(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: you can only create leases for your own properties.' });
    }

    const serviceCharge = parseNumberInRange(req.body.service_charge, 0, 1000000, 0);
    const advanceAmount = parseNumberInRange(req.body.advance_amount, 0, 50000000, monthlyRent * 2);
    const noticeDays = parseIntInRange(req.body.notice_period_days, 0, 365, 60);
    const dueDay = parseIntInRange(req.body.payment_due_day, 1, 28, 7);

    const newId = nextId(leases);
    const agreementNumber = `NT-LEASE-${new Date().getFullYear()}-${String(newId).padStart(3, '0')}`;

    const newLease = {
      id: newId,
      agreement_number: agreementNumber,
      property_id: propId,
      landlord_id: Number(prop.landlord_id),
      landlord_name: sanitizeString(req.body.landlord_name, 120) || req.user.full_name || 'Landlord',
      landlord_phone: sanitizeString(req.body.landlord_phone, 20) || req.user.phone || '',
      landlord_nid: sanitizeString(req.body.landlord_nid, 30),
      tenant_id: req.body.tenant_id ? (parsePositiveInt(req.body.tenant_id) || 0) : 0,
      tenant_name: tenantName,
      tenant_phone: sanitizeString(req.body.tenant_phone, 20),
      tenant_nid: sanitizeString(req.body.tenant_nid, 30),
      start_date: startDate,
      end_date: endDate,
      monthly_rent: monthlyRent,
      service_charge: serviceCharge,
      advance_amount: advanceAmount,
      advance_deposit_months: 2,
      notice_period_days: noticeDays,
      payment_due_day: dueDay,
      special_terms: sanitizeString(req.body.special_terms, 3000) ||
        '1. Rent payable by the 7th of every month.\n2. 60 days written notice prior to departure.\n3. Strictly residential usage.',
      status: 'draft',
      created_at: new Date().toISOString()
    };

    leases.unshift(newLease);
    writeStore(store);

    res.status(201).json({
      success: true,
      message: 'Digital Tenancy Agreement drafted successfully.',
      data: {
        id: newLease.id,
        agreement_number: newLease.agreement_number,
        property_id: newLease.property_id,
        status: newLease.status,
        created_at: newLease.created_at
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to create agreement.' });
  }
});

// PATCH /api/leases/:id/status - Update agreement status (owning landlord or admin only)
router.patch('/:id/status', writeLimiter, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const status = sanitizeString(req.body.status, 20).toLowerCase();

    if (!id || !isValidEnum(status, ALLOWED_STATUSES)) {
      return res.status(400).json({ success: false, message: 'Invalid lease ID or status.' });
    }

    const store = readStore();
    const leases = getCollection(store, 'lease_agreements');
    const lease = leases.find(l => Number(l.id) === id);

    if (!lease) {
      return res.status(404).json({ success: false, message: 'Lease not found.' });
    }

    const admin = isAdminUser(req.user);
    if (!admin && Number(lease.landlord_id) !== Number(req.user.id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: only the owning landlord or admin can change lease status.' });
    }

    lease.status = status;
    writeStore(store);

    res.json({
      success: true,
      message: `Agreement status updated to ${status}.`,
      status
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to update lease status.' });
  }
});

module.exports = router;
