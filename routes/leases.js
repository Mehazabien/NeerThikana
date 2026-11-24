/**
 * NeerThikana - Digital Lease Agreements API Routes
 * Implements Feature 5: Tenancy Agreement Generation & Verification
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

// GET /api/leases - List all agreements
router.get('/', (req, res) => {
  try {
    const store = getStore();
    const leases = (store.lease_agreements || []).map(l => {
      const prop = (store.properties || []).find(p => p.id === l.property_id) || {};
      return {
        ...l,
        property_title: prop.title || 'Rental Flat',
        property_location: `${prop.thana || 'Dhaka'}, ${prop.district || 'Dhaka'}`,
        property_address: prop.area_address || ''
      };
    });

    leases.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    res.json({
      success: true,
      count: leases.length,
      data: leases
    });
  } catch (err) {
    console.error('Error fetching leases:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch lease agreements' });
  }
});

// GET /api/leases/:id - View full legal agreement document
router.get('/:id', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const store = getStore();

    const lease = (store.lease_agreements || []).find(l => l.id === id);
    if (!lease) {
      return res.status(404).json({ success: false, message: 'Lease agreement not found' });
    }

    const prop = (store.properties || []).find(p => p.id === lease.property_id) || {};
    const cost = (store.property_costs || []).find(c => c.property_id === lease.property_id) || {};
    const landlord = (store.users || []).find(u => u.id === lease.landlord_id) || {};
    const tenant = (store.users || []).find(u => u.id === lease.tenant_id) || {};

    const documentData = {
      ...lease,
      property: {
        id: prop.id,
        title: prop.title,
        category: prop.category,
        district: prop.district,
        thana: prop.thana,
        area_address: prop.area_address,
        size_sqft: prop.size_sqft,
        bedrooms: prop.bedrooms,
        bathrooms: prop.bathrooms,
        balconies: prop.balconies,
        floor_number: prop.floor_number,
        gas_type: prop.gas_type,
        water_supply: prop.water_supply,
        electricity_type: prop.electricity_type
      },
      costs: {
        base_rent: lease.monthly_rent || cost.base_rent,
        service_charge: lease.service_charge || cost.service_charge,
        advance_amount: lease.advance_amount || cost.base_rent * 2,
        advance_deposit_months: lease.advance_deposit_months || 2
      },
      landlord: {
        name: lease.landlord_name || landlord.full_name,
        phone: lease.landlord_phone || landlord.phone,
        nid: lease.landlord_nid || '19822691234567890'
      },
      tenant: {
        name: lease.tenant_name || tenant.full_name,
        phone: lease.tenant_phone || tenant.phone,
        nid: lease.tenant_nid || '19912699876543210'
      }
    };

    res.json({
      success: true,
      data: documentData
    });
  } catch (err) {
    console.error('Error fetching lease details:', err);
    res.status(500).json({ success: false, message: 'Failed to load lease document' });
  }
});

// POST /api/leases - Draft a new agreement
router.post('/', (req, res) => {
  try {
    const {
      property_id,
      landlord_id,
      landlord_name,
      landlord_phone,
      landlord_nid,
      tenant_name,
      tenant_phone,
      tenant_nid,
      start_date,
      end_date,
      monthly_rent,
      service_charge,
      advance_amount,
      notice_period_days,
      payment_due_day,
      special_terms
    } = req.body;

    if (!property_id || !tenant_name || !monthly_rent || !start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: 'Please provide Property, Tenant Name, Monthly Rent, Start Date, and End Date.'
      });
    }

    const store = getStore();
    if (!store.lease_agreements) store.lease_agreements = [];

    const newId = store.lease_agreements.length > 0
      ? Math.max(...store.lease_agreements.map(l => l.id)) + 1
      : 1;

    const propId = parseInt(property_id, 10);
    const prop = (store.properties || []).find(p => p.id === propId);

    const agreementNumber = `NT-LEASE-${new Date().getFullYear()}-${String(newId).padStart(3, '0')}`;

    const newLease = {
      id: newId,
      agreement_number: agreementNumber,
      property_id: propId,
      landlord_id: parseInt(landlord_id || (prop ? prop.landlord_id : 1), 10),
      landlord_name: (landlord_name || 'Kabir Chowdhury').trim(),
      landlord_phone: (landlord_phone || '01711223344').trim(),
      landlord_nid: (landlord_nid || '19822691234567890').trim(),
      tenant_id: 4,
      tenant_name: tenant_name.trim(),
      tenant_phone: (tenant_phone || '01671998877').trim(),
      tenant_nid: (tenant_nid || '19912699876543210').trim(),
      start_date,
      end_date,
      monthly_rent: parseFloat(monthly_rent),
      service_charge: parseFloat(service_charge || 0),
      advance_amount: parseFloat(advance_amount || (parseFloat(monthly_rent) * 2)),
      advance_deposit_months: 2,
      notice_period_days: parseInt(notice_period_days || '60', 10),
      payment_due_day: parseInt(payment_due_day || '7', 10),
      special_terms: (special_terms || '1. Rent payable by the 7th of every month.\n2. 60 days written notice prior to departure.\n3. Strictly residential usage.').trim(),
      status: 'active',
      created_at: new Date().toISOString()
    };

    store.lease_agreements.unshift(newLease);
    saveStore(store);

    res.status(201).json({
      success: true,
      message: 'Digital Tenancy Agreement created successfully!',
      data: newLease
    });
  } catch (err) {
    console.error('Error creating lease:', err);
    res.status(500).json({ success: false, message: 'Failed to create agreement' });
  }
});

// PATCH /api/leases/:id/status - Update agreement status
router.patch('/:id/status', (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (!['draft', 'sent', 'active', 'terminated'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const store = getStore();
    const lease = (store.lease_agreements || []).find(l => l.id === id);

    if (!lease) {
      return res.status(404).json({ success: false, message: 'Lease not found' });
    }

    lease.status = status;
    saveStore(store);

    res.json({
      success: true,
      message: `Agreement status updated to ${status}.`,
      status
    });
  } catch (err) {
    console.error('Error updating lease status:', err);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
});

module.exports = router;
