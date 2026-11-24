/**
 * NeerThikana - Admin Panel API Routes
 * Implements Feature: System overview, listing management, and moderation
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

// GET /api/admin/stats - High-level platform statistics
router.get('/stats', (req, res) => {
  try {
    const store = getStore();
    const props = store.properties || [];
    const costs = store.property_costs || [];
    const users = store.users || [];
    const reviews = store.reviews || [];
    const appointments = store.visit_appointments || [];
    const leases = store.lease_agreements || [];

    const available = props.filter(p => p.status === 'available').length;
    const rented = props.filter(p => p.status === 'rented').length;
    
    // Unique districts
    const uniqueDistricts = new Set(props.map(p => p.district)).size;

    // Total monthly rent under management
    const totalRent = costs.reduce((acc, c) => acc + (parseFloat(c.base_rent) || 0), 0);
    const totalLivingCost = costs.reduce((acc, c) => acc + (parseFloat(c.total_monthly_cost) || 0), 0);

    res.json({
      success: true,
      data: {
        total_properties: props.length,
        available_properties: available,
        rented_properties: rented,
        total_users: users.length,
        total_reviews: reviews.length,
        total_appointments: appointments.length,
        total_leases: leases.length,
        unique_districts: uniqueDistricts,
        total_monthly_rent_volume: totalRent,
        total_monthly_living_volume: totalLivingCost
      }
    });
  } catch (err) {
    console.error('Error fetching admin stats:', err);
    res.status(500).json({ success: false, message: 'Server error loading stats' });
  }
});

// GET /api/admin/properties - Manage all listings with search/filter
router.get('/properties', (req, res) => {
  try {
    const { search, district, status, category } = req.query;
    const store = getStore();

    let list = store.properties.map(p => {
      const cost = (store.property_costs || []).find(c => c.property_id === p.id) || {};
      const photo = (store.property_photos || []).find(ph => ph.property_id === p.id && ph.is_cover) ||
                    (store.property_photos || []).find(ph => ph.property_id === p.id) || {};
      const landlord = (store.users || []).find(u => u.id === p.landlord_id) || {};
      const reviewList = (store.reviews || []).filter(r => r.property_id === p.id);
      const avgRating = reviewList.length > 0 
        ? parseFloat((reviewList.reduce((acc, r) => acc + r.rating, 0) / reviewList.length).toFixed(1))
        : null;

      return {
        ...p,
        base_rent: cost.base_rent || 0,
        total_monthly_cost: cost.total_monthly_cost || 0,
        cover_image: photo.photo_url || 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80',
        landlord_name: landlord.full_name || 'Landlord',
        landlord_phone: landlord.phone || '',
        review_count: reviewList.length,
        average_rating: avgRating
      };
    });

    // Filtering
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(p => 
        (p.title && p.title.toLowerCase().includes(q)) ||
        (p.district && p.district.toLowerCase().includes(q)) ||
        (p.thana && p.thana.toLowerCase().includes(q)) ||
        (p.area_address && p.area_address.toLowerCase().includes(q)) ||
        (p.id && String(p.id) === q)
      );
    }

    if (district && district.toLowerCase() !== 'all') {
      list = list.filter(p => p.district && p.district.toLowerCase() === district.toLowerCase());
    }

    if (status && status.toLowerCase() !== 'all') {
      list = list.filter(p => p.status === status);
    }

    if (category && category.toLowerCase() !== 'all') {
      list = list.filter(p => p.category === category);
    }

    res.json({
      success: true,
      count: list.length,
      data: list
    });
  } catch (err) {
    console.error('Error fetching admin properties:', err);
    res.status(500).json({ success: false, message: 'Server error loading properties' });
  }
});

// DELETE /api/admin/properties/:id - Delete any bad or reported listing
router.delete('/properties/:id', (req, res) => {
  try {
    const propId = parseInt(req.params.id, 10);
    const store = getStore();

    const initialCount = store.properties.length;
    store.properties = store.properties.filter(p => p.id !== propId);

    if (store.properties.length === initialCount) {
      return res.status(404).json({ success: false, message: 'Property not found' });
    }

    // Clean up relations
    if (store.property_costs) {
      store.property_costs = store.property_costs.filter(c => c.property_id !== propId);
    }
    if (store.property_photos) {
      store.property_photos = store.property_photos.filter(ph => ph.property_id !== propId);
    }
    if (store.reviews) {
      store.reviews = store.reviews.filter(r => r.property_id !== propId);
    }
    if (store.visit_appointments) {
      store.visit_appointments = store.visit_appointments.filter(a => a.property_id !== propId);
    }
    if (store.conversations) {
      store.conversations = store.conversations.filter(c => c.property_id !== propId);
    }

    saveStore(store);

    res.json({
      success: true,
      message: `Property ID #${propId} has been deleted by Admin.`
    });
  } catch (err) {
    console.error('Error deleting property by admin:', err);
    res.status(500).json({ success: false, message: 'Server error deleting property' });
  }
});

// GET /api/admin/users - Platform users list
router.get('/users', (req, res) => {
  try {
    const store = getStore();
    res.json({
      success: true,
      data: store.users || []
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error loading users' });
  }
});

module.exports = router;
