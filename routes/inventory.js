/**
 * NeerThikana - Landlord Inventory Management API Routes
 * Implements Feature 1: Rental listings and landlord inventory management
 */
const express = require('express');
const router = express.Router();
const db = require('../config/db');

const DEFAULT_LANDLORD_ID = parseInt(process.env.DEMO_LANDLORD_ID || '1', 10);

// GET /api/landlord/inventory - View all properties owned by landlord
router.get('/inventory', async (req, res) => {
  try {
    const landlordId = req.query.landlord_id ? parseInt(req.query.landlord_id, 10) : DEFAULT_LANDLORD_ID;

    const properties = await db.query(`
      SELECT 
        p.*,
        c.base_rent,
        c.service_charge,
        c.est_gas_bill,
        c.est_water_bill,
        c.est_electricity_bill,
        c.total_monthly_cost,
        (SELECT photo_url FROM property_photos ph WHERE ph.property_id = p.id AND ph.is_cover = 1 LIMIT 1) as cover_image
      FROM properties p
      JOIN property_costs c ON p.id = c.property_id
      WHERE p.landlord_id = ?
      ORDER BY p.id DESC
    `, [landlordId]);

    const landlordProps = properties.filter(p => p.landlord_id === landlordId);

    // Summary statistics for landlord dashboard
    const stats = {
      total: landlordProps.length,
      available: landlordProps.filter(p => p.status === 'available').length,
      rented: landlordProps.filter(p => p.status === 'rented').length,
      total_monthly_expected_revenue: landlordProps
        .filter(p => p.status === 'rented')
        .reduce((sum, p) => sum + Number(p.base_rent), 0)
    };

    res.json({
      success: true,
      stats,
      data: landlordProps
    });
  } catch (err) {
    console.error('Error fetching landlord inventory:', err);
    res.status(500).json({ success: false, message: 'Failed to load inventory' });
  }
});

// POST /api/landlord/properties - Add a new property to inventory
router.post('/properties', async (req, res) => {
  try {
    const landlordId = req.body.landlord_id ? parseInt(req.body.landlord_id, 10) : DEFAULT_LANDLORD_ID;
    const {
      title,
      description,
      category,
      district,
      thana,
      area_address,
      size_sqft,
      bedrooms,
      bathrooms,
      balconies,
      floor_number,
      total_floors,
      has_lift,
      gas_type,
      water_supply,
      electricity_type,
      generator_backup,
      bachelor_allowed,
      available_from,
      // Cost fields (Feature 2)
      base_rent,
      service_charge,
      est_gas_bill,
      est_water_bill,
      est_electricity_bill,
      advance_deposit_months,
      photo_url
    } = req.body;

    // Validation
    if (!title || !thana || !area_address || !base_rent) {
      return res.status(400).json({
        success: false,
        message: 'Please provide Title, Location/Thana, Address, and Base Rent.'
      });
    }

    // 1. Insert into properties
    const propResult = await db.query(`
      INSERT INTO properties (
        landlord_id, district, title, description, category, thana, area_address,
        size_sqft, bedrooms, bathrooms, balconies, floor_number, total_floors,
        has_lift, gas_type, water_supply, electricity_type, generator_backup,
        bachelor_allowed, status, available_from
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      landlordId,
      district || 'Dhaka',
      title,
      description || 'No description provided.',
      category || 'family',
      thana,
      area_address,
      parseInt(size_sqft || '1000', 10),
      parseInt(bedrooms || '2', 10),
      parseInt(bathrooms || '2', 10),
      parseInt(balconies || '1', 10),
      parseInt(floor_number || '2', 10),
      parseInt(total_floors || '6', 10),
      has_lift ? 1 : 0,
      gas_type || 'titas_line',
      water_supply || 'wasa_24_7',
      electricity_type || 'prepaid',
      generator_backup || 'partial',
      bachelor_allowed ? 1 : 0,
      'available',
      available_from || new Date().toISOString().split('T')[0]
    ]);

    const propertyId = propResult.insertId;

    // 2. Insert into property_costs
    const bRent = parseFloat(base_rent || 0);
    const sCharge = parseFloat(service_charge || 0);
    const gBill = parseFloat(est_gas_bill || 0);
    const wBill = parseFloat(est_water_bill || 0);
    const eBill = parseFloat(est_electricity_bill || 0);
    const advMonths = parseInt(advance_deposit_months || '2', 10);

    await db.query(`
      INSERT INTO property_costs (
        property_id, base_rent, service_charge, est_gas_bill, est_water_bill, est_electricity_bill, advance_deposit_months
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [propertyId, bRent, sCharge, gBill, wBill, eBill, advMonths]);

    // 3. Insert cover photo
    const imageToUse = photo_url && photo_url.trim().length > 0 
      ? photo_url.trim() 
      : 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=800&q=80';

    await db.query(`
      INSERT INTO property_photos (property_id, photo_url, is_cover)
      VALUES (?, ?, 1)
    `, [propertyId, imageToUse]);

    const totalCost = bRent + sCharge + gBill + wBill + eBill;

    res.status(201).json({
      success: true,
      message: 'Property listed successfully in landlord inventory!',
      data: {
        id: propertyId,
        title,
        thana,
        total_monthly_cost: totalCost
      }
    });
  } catch (err) {
    console.error('Error creating property in inventory:', err);
    res.status(500).json({ success: false, message: 'Failed to create listing' });
  }
});

// PATCH /api/landlord/properties/:id/status - Toggle Available / Rented
router.patch('/properties/:id/status', async (req, res) => {
  try {
    const propId = parseInt(req.params.id, 10);
    const { status } = req.body;

    if (!['available', 'rented', 'inactive'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value' });
    }

    await db.query(`UPDATE properties SET status = ? WHERE id = ?`, [status, propId]);

    res.json({
      success: true,
      message: `Property status updated to "${status}"`,
      status
    });
  } catch (err) {
    console.error('Error updating property status:', err);
    res.status(500).json({ success: false, message: 'Failed to update status' });
  }
});

// DELETE /api/landlord/properties/:id - Delete property listing
router.delete('/properties/:id', async (req, res) => {
  try {
    const propId = parseInt(req.params.id, 10);
    await db.query(`DELETE FROM properties WHERE id = ?`, [propId]);

    res.json({
      success: true,
      message: 'Property listing removed from inventory successfully.'
    });
  } catch (err) {
    console.error('Error deleting property:', err);
    res.status(500).json({ success: false, message: 'Failed to delete property' });
  }
});

module.exports = router;
