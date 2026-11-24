/**
 * NeerThikana - Visit Appointments API Routes
 * Implements Feature 4: Physical Home Visit Scheduling
 */
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

function getStore() {
  return JSON.parse(fs.readFileSync(storePath, 'utf8'));
}

function saveStore(data) {
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/appointments - List visits
router.get('/', (req, res) => {
  try {
    const store = getStore();
    const role = req.query.role || 'all'; // 'tenant', 'landlord', or 'all'
    const userId = parseInt(req.query.user_id || (role === 'landlord' ? '1' : '4'), 10);

    let list = store.visit_appointments || [];

    if (role === 'landlord') {
      list = list.filter(a => a.landlord_id === userId);
    } else if (role === 'tenant') {
      list = list.filter(a => a.tenant_id === userId);
    }

    // Enrich with current property details and photos
    const enriched = list.map(a => {
      const prop = (store.properties || []).find(p => p.id === a.property_id) || {};
      const photo = (store.property_photos || []).find(ph => ph.property_id === a.property_id) || {};
      const landlord = (store.users || []).find(u => u.id === a.landlord_id) || {};

      return {
        ...a,
        property_title: a.property_title || prop.title || 'Dhaka Rental Flat',
        property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
        property_address: prop.area_address || '',
        property_image: photo.photo_url || 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
        landlord_name: landlord.full_name || 'Dhaka Property Owner',
        landlord_phone: landlord.phone || '01711223344'
      };
    });

    enriched.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json({
      success: true,
      count: enriched.length,
      data: enriched
    });
  } catch (err) {
    console.error('Error fetching appointments:', err);
    res.status(500).json({ success: false, message: 'Failed to load appointments' });
  }
});

// POST /api/appointments - Schedule a new physical visit
router.post('/', (req, res) => {
  try {
    const {
      property_id,
      tenant_id,
      tenant_name,
      tenant_phone,
      preferred_date,
      time_slot,
      tenant_note
    } = req.body;

    if (!property_id || !preferred_date || !time_slot) {
      return res.status(400).json({
        success: false,
        message: 'Please provide Property ID, preferred date, and time slot.'
      });
    }

    const store = getStore();
    if (!store.visit_appointments) store.visit_appointments = [];

    const propId = parseInt(property_id, 10);
    const prop = (store.properties || []).find(p => p.id === propId);

    if (!prop) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    const newId = store.visit_appointments.length > 0
      ? Math.max(...store.visit_appointments.map(a => a.id)) + 1
      : 1;

    const newAppt = {
      id: newId,
      property_id: propId,
      property_title: prop.title,
      tenant_id: parseInt(tenant_id || '4', 10),
      tenant_name: (tenant_name || 'Rahimul Islam').trim(),
      tenant_phone: (tenant_phone || '01671998877').trim(),
      landlord_id: prop.landlord_id || 1,
      preferred_date,
      time_slot, // 'morning', 'afternoon', 'evening'
      status: 'pending',
      tenant_note: (tenant_note || '').trim(),
      created_at: new Date().toISOString()
    };

    store.visit_appointments.unshift(newAppt);
    saveStore(store);

    res.status(201).json({
      success: true,
      message: 'Visit appointment booked successfully! The landlord will confirm your request.',
      data: newAppt
    });
  } catch (err) {
    console.error('Error creating appointment:', err);
    res.status(500).json({ success: false, message: 'Failed to schedule appointment' });
  }
});

// PATCH /api/appointments/:id/status - Update visit appointment status
router.patch('/:id/status', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (!['pending', 'accepted', 'declined', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }

    const store = getStore();
    const appt = (store.visit_appointments || []).find(a => a.id === id);

    if (!appt) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    appt.status = status;
    appt.updated_at = new Date().toISOString();
    saveStore(store);

    res.json({
      success: true,
      message: `Appointment status updated to "${status}".`,
      data: appt
    });
  } catch (err) {
    console.error('Error updating appointment status:', err);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
});

module.exports = router;
