/**
 * NeerThikana - Visit Appointments API Routes
 * Strictly authenticated; users only see/manage appointments they participate in (or admin sees all).
 */
const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { readStore, writeStore, getCollection, nextId } = require('../utils/store');
const {
  parsePositiveInt,
  sanitizeString,
  isValidEnum,
  isValidDateString,
  isValidBdPhone,
  safeImageUrl,
  maskPhone,
  createRateLimiter
} = require('../utils/security');

const ALLOWED_SLOTS = new Set(['morning', 'afternoon', 'evening']);
const ALLOWED_STATUSES = new Set(['pending', 'accepted', 'declined', 'completed', 'cancelled']);

const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many appointment requests. Please wait a moment.'
});

router.use(requireAuth);

function isAdminUser(user) {
  return user && user.role === 'admin' && !user.is_demo;
}

// GET /api/appointments - List visits belonging to authenticated user (admin sees all)
router.get('/', (req, res) => {
  try {
    const store = readStore();
    const all = getCollection(store, 'visit_appointments');
    const properties = getCollection(store, 'properties');
    const photos = getCollection(store, 'property_photos');
    const users = getCollection(store, 'users');

    const admin = isAdminUser(req.user);
    const userId = admin ? null : Number(req.user.id);

    const list = admin
      ? all
      : all.filter(a => Number(a.tenant_id) === userId || Number(a.landlord_id) === userId);

    const enriched = list.map(a => {
      const prop = properties.find(p => Number(p.id) === Number(a.property_id)) || {};
      const photo = photos.find(ph => Number(ph.property_id) === Number(a.property_id) && ph.is_cover) ||
                    photos.find(ph => Number(ph.property_id) === Number(a.property_id)) || {};
      const landlord = users.find(u => Number(u.id) === Number(a.landlord_id)) || {};

      // Show full phone only after accepted or to the owner/admin
      const revealContact = admin || a.status === 'accepted' || a.status === 'completed';

      return {
        id: Number(a.id),
        property_id: Number(a.property_id),
        property_title: a.property_title || prop.title || 'Rental Flat',
        property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
        property_address: prop.area_address || '',
        property_image: safeImageUrl(photo.photo_url),
        tenant_id: Number(a.tenant_id),
        tenant_name: a.tenant_name || 'Tenant',
        tenant_phone: revealContact || Number(a.tenant_id) === userId ? (a.tenant_phone || '') : maskPhone(a.tenant_phone),
        landlord_id: Number(a.landlord_id),
        landlord_name: landlord.full_name || 'Property Owner',
        landlord_phone: revealContact || Number(a.landlord_id) === userId ? (landlord.phone || '') : maskPhone(landlord.phone),
        preferred_date: a.preferred_date,
        time_slot: a.time_slot,
        status: a.status,
        tenant_note: a.tenant_note || '',
        created_at: a.created_at
      };
    });

    enriched.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to load appointments.' });
  }
});

// POST /api/appointments - Schedule a new physical visit (tenant_id derived from req.user.id)
router.post('/', writeLimiter, (req, res) => {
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

    if (tenantPhone && !isValidBdPhone(tenantPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid Bangladeshi mobile number.'
      });
    }

    const store = readStore();
    const properties = getCollection(store, 'properties');
    const appointments = getCollection(store, 'visit_appointments');

    const prop = properties.find(p => Number(p.id) === propId);
    if (!prop) {
      return res.status(404).json({ success: false, message: 'Property not found.' });
    }

    const newAppt = {
      id: nextId(appointments),
      property_id: propId,
      property_title: prop.title,
      tenant_id: Number(req.user.id),
      tenant_name: req.user.full_name || 'Tenant',
      tenant_phone: tenantPhone || req.user.phone || '',
      landlord_id: Number(prop.landlord_id),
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
      message: 'Visit appointment booked successfully.',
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
  } catch {
    res.status(500).json({ success: false, message: 'Failed to schedule appointment.' });
  }
});

// PATCH /api/appointments/:id/status - Update status (related tenant, landlord, or admin only)
router.patch('/:id/status', writeLimiter, (req, res) => {
  try {
    const id = parsePositiveInt(req.params.id);
    const status = sanitizeString(req.body.status, 20).toLowerCase();

    if (!id || !isValidEnum(status, ALLOWED_STATUSES)) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID or status value.' });
    }

    const store = readStore();
    const appointments = getCollection(store, 'visit_appointments');
    const appt = appointments.find(a => Number(a.id) === id);

    if (!appt) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const admin = isAdminUser(req.user);
    const userId = admin ? null : Number(req.user.id);
    const isTenant = Number(appt.tenant_id) === userId;
    const isLandlord = Number(appt.landlord_id) === userId;

    if (!admin && !isTenant && !isLandlord) {
      return res.status(403).json({ success: false, message: 'Forbidden: you do not have access to this appointment.' });
    }

    // Tenants may only cancel their own appointments
    if (!admin && isTenant && !isLandlord && status !== 'cancelled') {
      return res.status(403).json({ success: false, message: 'Forbidden: only the landlord can accept, decline, or complete a visit.' });
    }

    appt.status = status;
    appt.updated_at = new Date().toISOString();
    writeStore(store);

    res.json({
      success: true,
      message: `Appointment status updated to "${status}".`,
      data: {
        id: Number(appt.id),
        status: appt.status,
        updated_at: appt.updated_at
      }
    });
  } catch {
    res.status(500).json({ success: false, message: 'Failed to update appointment status.' });
  }
});

module.exports = router;
