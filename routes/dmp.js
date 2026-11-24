/**
 * NeerThikana - DMP Police Verification Form API Routes
 * Implements Feature 1: Citizen Information Management System (CIMS) Tenant Form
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

// POST /api/dmp/submit - Save tenant police verification form
router.post('/submit', (req, res) => {
  try {
    const formData = req.body;
    const store = getStore();
    if (!store.dmp_forms) store.dmp_forms = [];

    const newId = store.dmp_forms.length > 0 ? Math.max(...store.dmp_forms.map(f => f.id)) + 1 : 1;
    const refCode = `DMP-CIMS-2026-${String(newId).padStart(4, '0')}`;

    const newRecord = {
      id: newId,
      ref_code: refCode,
      tenant_name: formData.tenant_name || 'Anonymous Tenant',
      father_name: formData.father_name || '',
      mother_name: formData.mother_name || '',
      dob: formData.dob || '',
      marital_status: formData.marital_status || 'Married',
      religion: formData.religion || 'Islam',
      nid_number: formData.nid_number || '',
      passport_number: formData.passport_number || '',
      phone: formData.phone || '',
      email: formData.email || '',
      occupation: formData.occupation || '',
      workplace_address: formData.workplace_address || '',
      permanent_address: {
        village_road: formData.perm_village || '',
        post_office: formData.perm_post || '',
        thana: formData.perm_thana || '',
        district: formData.perm_district || ''
      },
      rented_address: {
        flat_floor: formData.rent_flat || '',
        holding_no: formData.rent_holding || '',
        road_block: formData.rent_road || '',
        thana: formData.rent_thana || '',
        district: formData.rent_district || 'Dhaka',
        landlord_name: formData.landlord_name || '',
        landlord_phone: formData.landlord_phone || ''
      },
      emergency_contact: {
        name: formData.emg_name || '',
        relation: formData.emg_relation || '',
        address: formData.emg_address || '',
        phone: formData.emg_phone || ''
      },
      family_members: Array.isArray(formData.family_members) ? formData.family_members : [],
      housemaid: {
        name: formData.maid_name || '',
        nid: formData.maid_nid || '',
        phone: formData.maid_phone || '',
        address: formData.maid_address || ''
      },
      driver: {
        name: formData.driver_name || '',
        nid: formData.driver_nid || '',
        phone: formData.driver_phone || '',
        license: formData.driver_license || ''
      },
      previous_landlord: {
        name: formData.prev_landlord_name || '',
        phone: formData.prev_landlord_phone || '',
        address: formData.prev_landlord_address || ''
      },
      created_at: new Date().toISOString()
    };

    store.dmp_forms.unshift(newRecord);
    saveStore(store);

    res.status(201).json({
      success: true,
      message: 'DMP Police Verification Form generated successfully',
      data: newRecord
    });
  } catch (err) {
    console.error('Error saving DMP form:', err);
    res.status(500).json({ success: false, message: 'Server error saving DMP verification form' });
  }
});

// GET /api/dmp/:id - Fetch single DMP form for official printable view
router.get('/:id', (req, res) => {
  try {
    const store = getStore();
    const idOrRef = req.params.id;
    const form = (store.dmp_forms || []).find(f => f.id === parseInt(idOrRef, 10) || f.ref_code === idOrRef);

    if (!form) {
      // Fallback sample form for preview if empty
      const sample = {
        id: 1,
        ref_code: 'DMP-CIMS-2026-0001',
        tenant_name: 'Rahimul Islam',
        father_name: 'Rafiqul Islam',
        mother_name: 'Rokeya Begum',
        dob: '1994-06-15',
        marital_status: 'Married',
        religion: 'Islam',
        nid_number: '19942691234567890',
        phone: '01671998877',
        email: 'rahim@gmail.com',
        occupation: 'Software Engineer (Data Systems Ltd.)',
        workplace_address: 'Plot 7, Block B, Bashundhara R/A, Dhaka',
        permanent_address: {
          village_road: 'Vill: Krishnapur, Master Para Road',
          post_office: 'Chowmuhani',
          thana: 'Begumganj',
          district: 'Noakhali'
        },
        rented_address: {
          flat_floor: 'Flat 4B, 4th Floor',
          holding_no: 'House 42, Road 7',
          road_block: 'Block C, Bashundhara R/A',
          thana: 'Bhatara',
          district: 'Dhaka',
          landlord_name: 'Kabir Chowdhury',
          landlord_phone: '01711223344'
        },
        emergency_contact: {
          name: 'Shahidul Islam (Brother)',
          relation: 'Elder Brother',
          address: 'Mirpur-10, Dhaka',
          phone: '01712998877'
        },
        family_members: [
          { name: 'Nusrat Jahan', age: '28', relation: 'Wife', occupation: 'Teacher', phone: '01715000000' },
          { name: 'Rayyan Islam', age: '3', relation: 'Son', occupation: 'Child', phone: 'N/A' }
        ],
        housemaid: {
          name: 'Fatema Begum',
          nid: '19852691234560000',
          phone: '01811223344',
          address: 'Bhatara, Dhaka'
        },
        driver: {
          name: 'N/A',
          nid: '',
          phone: '',
          license: ''
        },
        previous_landlord: {
          name: 'Engr. Mofizur Rahman',
          phone: '01819223344',
          address: 'House 14, Road 3, Dhanmondi, Dhaka'
        },
        created_at: new Date().toISOString()
      };
      return res.json({ success: true, data: sample });
    }

    res.json({ success: true, data: form });
  } catch (err) {
    console.error('Error fetching DMP form:', err);
    res.status(500).json({ success: false, message: 'Server error loading DMP form' });
  }
});

// GET /api/dmp - List all DMP verification forms
router.get('/', (req, res) => {
  try {
    const store = getStore();
    res.json({ success: true, data: store.dmp_forms || [] });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error loading list' });
  }
});

module.exports = router;
