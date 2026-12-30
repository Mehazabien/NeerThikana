/**
 * NeerThikana - Visit Appointments API Routes
 * - Rejects past dates, booking own property, duplicate active bookings, and invalid transitions
 * - Pending appointments do NOT reveal exact street address to the tenant before acceptance
 */
const express = require('express');
const router = express.Router();
const { requireAuth, rejectDemoWrite } = require('../middleware/auth');
const { readStore, writeStore, handleWriteError, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidEnum,
  isValidDateString,
  isValidBdPhone,
  safeImageUrl,
  maskPhone,
  maskAreaAddress,
  sameUserId,
  createRateLimiter
} = require('../utils/security');

const ALLOWED_SLOTS = new Set(['morning', 'afternoon', 'evening']);
const ALLOWED_STATUSES = new Set(['pending', 'accepted', 'declined', 'completed', 'cancelled']);
const VALID_TRANSITIONS = {
  pending: new Set(['accepted', 'declined', 'cancelled']),
  accepted: new Set(['completed', 'cancelled']),
  declined: new Set([]),
  completed: new Set([]),
  cancelled: new Set([])
};

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many appointment requests. Please wait a moment.'
});

router.use(requireAuth);

function isAdminUser(user) {
  return user && user.role === 'admin' && !user.is_demo;
}

function todayIsoDate() {
  return new Date().toISOString().split('T')[0];
}

// GET /api/appointments
router.get('/', (req, res) => {
  try {
    const store = readStore();
    const all = getCollection(store, 'visit_appointments');
    const properties = getCollection(store, 'properties');
    const photos = getCollection(store, 'property_photos');
    const users = getCollection(store, 'users');

    const admin = isAdminUser(req.user);
    const userId = admin ? null : req.user.id;
    const list = admin ? all : all.filter(a => sameUserId(a.tenant_id, userId) || sameUserId(a.landlord_id, userId));

    const enriched = list.map(a => {
      const prop = properties.find(p => Number(p.id) === Number(a.property_id)) || {};
      const photo = photos.find(ph => Number(ph.property_id) === Number(a.property_id) && ph.is_cover) ||
                    photos.find(ph => Number(ph.property_id) === Number(a.property_id)) || {};
      const landlord = users.find(u => sameUserId(u.id, a.landlord_id)) || {};

      const isOwner = admin || sameUserId(a.landlord_id, userId);
      const isApproved = a.status === 'accepted' || a.status === 'completed';
      const revealContact = isOwner || isApproved;
      const revealAddress = isOwner || isApproved;

      return {
        id: Number(a.id),
        property_id: Number(a.property_id),
        property_title: a.property_title || prop.title || 'Rental Flat',
        property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
        property_address: revealAddress ? (prop.area_address || '') : maskAreaAddress(prop.area_address, prop.thana, prop.district),
        property_image: safeImageUrl(photo.photo_url),
        tenant_id: a.tenant_id,
        tenant_name: a.tenant_name || 'Tenant',
        tenant_phone: revealContact || sameUserId(a.tenant_id, userId) ? (a.tenant_phone || '') : maskPhone(a.tenant_phone),
        landlord_id: a.landlord_id,
        landlord_name: landlord.full_name || 'Property Owner',
        landlord_phone: revealContact ? (landlord.phone || '') : maskPhone(landlord.phone),
        preferred_date: a.preferred_date,
        time_slot: a.time_slot,
        status: a.status,
        tenant_note: a.tenant_note || '',
        created_at: a.created_at
      };
    });

    enriched.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    res.json({ success: true, count: enriched.length, data: enriched });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load appointments.' });
  }
});

// POST /api/appointments
router.post('/', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    if (isAdminUser(req.user)) {
      return res.status(403).json({ success: false, message: 'Admin accounts cannot book tenant visits.' });
    }

    const propId = parsePositiveInt(req.body.property_id);
    const preferredDate = sanitizeString(req.body.preferred_date, 20);
    const timeSlot = sanitizeString(req.body.time_slot, 20).toLowerCase();
    const tenantPhone = sanitizeString(req.body.tenant_phone || req.user.phone || '', 20);
    const tenantNote = sanitizeString(req.body.tenant_note, 600);

    if (!propId || !isValidDateString(preferredDate) || !isValidEnum(timeSlot, ALLOWED_SLOTS)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid Property ID, date (YYYY-MM-DD), and time slot.'
      });
    }
    if (preferredDate < todayIsoDate()) {
      return res.status(400).json({ success: false, message: 'Visit date cannot be in the past.' });
    }
    if (tenantPhone && !isValidBdPhone(tenantPhone)) {
      return res.status(400).json({ success: false, message: 'Please provide a valid Bangladeshi mobile number.' });
    }

    const store = readStore();
    const prop = getCollection(store, 'properties').find(p => Number(p.id) === propId);
    if (!prop) return res.status(404).json({ success: false, message: 'Property not found.' });
    if (sameUserId(prop.landlord_id, req.user.id)) {
      return res.status(400).json({ success: false, message: 'You cannot book a visit for your own property.' });
    }

    const appointments = getCollection(store, 'visit_appointments');
    const duplicate = appointments.some(a =>
      Number(a.property_id) === propId &&
      sameUserId(a.tenant_id, req.user.id) &&
      a.preferred_date === preferredDate &&
      a.time_slot === timeSlot &&
      (a.status === 'pending' || a.status === 'accepted')
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'You already have an active visit request for this property, date, and time slot.'
      });
    }

    const newAppt = {
      id: nextId(appointments),
      property_id: propId,
      property_title: prop.title,
      tenant_id: req.user.id,
      tenant_name: req.user.full_name || 'Tenant',
      tenant_phone: tenantPhone || req.user.phone || '',
      landlord_id: prop.landlord_id,
      preferred_date: preferredDate,
      time_slot: timeSlot,
      status: 'pending',
      tenant_note: tenantNote,
      created_at: new Date().toISOString()
    };

    appointments.unshift(newAppt);
    writeStore(store);

    res.status(201).json({
      success: true,
      message: 'Visit appointment requested successfully.',
      data: {
        id: newAppt.id,
        property_id: newAppt.property_id,
        property_title: newAppt.property_title,
        preferred_date: newAppt.preferred_date,
        time_slot: newAppt.time_slot,
        status: newAppt.status,
        created_at: newAppt.created_at
      }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to schedule appointment.');
  }
});

// PATCH /api/appointments/:id/status
router.patch('/:id/status', rejectDemoWrite, writeLimiter, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const status = sanitizeString(req.body.status, 20).toLowerCase();
    if (!id || !isValidEnum(status, ALLOWED_STATUSES)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID or status value.' });
    }

    const store = readStore();
    const appt = getCollection(store, 'visit_appointments').find(a => Number(a.id) === id);
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });

    const admin = isAdminUser(req.user);
    const userId = admin ? null : req.user.id;
    const isTenant = sameUserId(appt.tenant_id, userId);
    const isLandlord = sameUserId(appt.landlord_id, userId);

    if (!admin && !isTenant && !isLandlord) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this appointment.' });
    }
    if (!admin && isTenant && !isLandlord && status !== 'cancelled') {
      return res.status(403).json({ success: false, message: 'Forbidden: only the landlord can accept, decline, or complete a visit.' });
    }

    const allowedNext = VALID_TRANSITIONS[appt.status] || new Set();
    if (!allowedNext.has(status)) {
      return res.status(409).json({
        success: false,
        message: `Cannot change appointment status from "${appt.status}" to "${status}".`
      });
    }

    appt.status = status;
    appt.updated_at = new Date().toISOString();
    writeStore(store);

    res.json({
      success: true,
      message: `Appointment status updated to "${status}".`,
      data: { id: Number(appt.id), status: appt.status, updated_at: appt.updated_at }
    });
  } catch (err) {
    return handleWriteError(res, err, 'Failed to update appointment status.');
  }
});

module.exports = router;
