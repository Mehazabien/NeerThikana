/**
 * NeerThikana - Database Access Layer
 * Supports MySQL with graceful fallback to persistent JSON storage.
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const initialData = require('../data/initial-data');

let pool = null;
let useMySQL = false;
const storeFilePath = path.join(__dirname, '..', 'data', 'store.json');

// Ensure data folder exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

// In-memory / file-persisted JSON fallback store
let localStore = {
  users: [...initialData.users],
  properties: [...initialData.properties],
  property_costs: [...initialData.property_costs],
  property_photos: [...initialData.property_photos]
};

// Load saved local data if exists
function loadLocalStore() {
  try {
    if (fs.existsSync(storeFilePath)) {
      const content = fs.readFileSync(storeFilePath, 'utf8');
      localStore = JSON.parse(content);
    } else {
      saveLocalStore();
    }
  } catch (err) {
    console.error('[DB] Warning loading store.json:', err.message);
  }
}

function saveLocalStore() {
  try {
    fs.writeFileSync(storeFilePath, JSON.stringify(localStore, null, 2), 'utf8');
  } catch (err) {
    console.error('[DB] Error saving store.json:', err.message);
  }
}

loadLocalStore();

async function initDB() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'neerthikana_db';

  try {
    // Attempt MySQL connection
    pool = mysql.createPool({
      host,
      port,
      user,
      password,
      database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0
    });

    const conn = await pool.getConnection();
    await conn.ping();
    conn.release();

    useMySQL = true;
    console.log(`[DB] Successfully connected to MySQL at ${host}:${port}/${database}`);

    // Verify / auto-seed if empty
    try {
      const [rows] = await pool.query('SELECT COUNT(*) as cnt FROM properties');
      if (rows[0].cnt === 0) {
        console.log('[DB] Seeding initial Dhaka rental data into MySQL...');
        const seedSqlPath = path.join(__dirname, '..', 'database', 'seed.sql');
        if (fs.existsSync(seedSqlPath)) {
          const sql = fs.readFileSync(seedSqlPath, 'utf8');
          const statements = sql.split(';').map(s => s.trim()).filter(s => s.length > 0 && !s.startsWith('--') && !s.startsWith('USE'));
          for (const stmt of statements) {
            await pool.query(stmt);
          }
          console.log('[DB] MySQL database seeded successfully.');
        }
      }
    } catch (err) {
      console.warn('[DB] MySQL table check notice:', err.message);
    }
  } catch (err) {
    useMySQL = false;
    pool = null;
    console.log(`[DB] MySQL notice: Could not connect to MySQL (${err.code || err.message}).`);
    console.log('[DB] Running in zero-config persistent storage mode (data/store.json).');
    console.log('[DB] To enable MySQL, create the DB and update credentials in .env.');
  }
}

// Universal query wrapper supporting MySQL and fallback
async function query(sql, params = []) {
  if (useMySQL && pool) {
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  // Fallback simulator for core Phase 1 queries
  return executeLocalQuery(sql, params);
}

function executeLocalQuery(sql, params) {
  const s = sql.trim();
  const lower = s.toLowerCase();

  // SELECT for properties with cost JOIN
  if (lower.includes('from properties p') || lower.includes('from properties')) {
    let list = localStore.properties.map(p => {
      const cost = localStore.property_costs.find(c => c.property_id === p.id) || {
        base_rent: 0,
        service_charge: 0,
        est_gas_bill: 0,
        est_water_bill: 0,
        est_electricity_bill: 0,
        advance_deposit_months: 2,
        total_monthly_cost: 0
      };
      const coverPhoto = localStore.property_photos.find(ph => ph.property_id === p.id && ph.is_cover) ||
                         localStore.property_photos.find(ph => ph.property_id === p.id);

      return {
        ...p,
        base_rent: Number(cost.base_rent),
        service_charge: Number(cost.service_charge),
        est_gas_bill: Number(cost.est_gas_bill),
        est_water_bill: Number(cost.est_water_bill),
        est_electricity_bill: Number(cost.est_electricity_bill),
        advance_deposit_months: Number(cost.advance_deposit_months),
        total_monthly_cost: Number(cost.total_monthly_cost || (
          cost.base_rent + cost.service_charge + cost.est_gas_bill + cost.est_water_bill + cost.est_electricity_bill
        )),
        cover_image: coverPhoto ? coverPhoto.photo_url : 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80'
      };
    });

    // Check if filtering by landlord_id
    if (lower.includes('landlord_id = ?')) {
      const lId = Number(params[0]);
      list = list.filter(item => item.landlord_id === lId);
    }

    // Check if filtering by id
    if (lower.includes('where p.id = ?') || lower.includes('where id = ?') || lower.includes('p.id = ?')) {
      const pId = Number(params[0]);
      list = list.filter(item => item.id === pId);
    }

    return list;
  }

  // INSERT INTO properties
  if (lower.startsWith('insert into properties')) {
    const newId = localStore.properties.length > 0 ? Math.max(...localStore.properties.map(p => p.id)) + 1 : 1;
    let landlord_id, district, title, description, category, thana, area_address,
        size_sqft, bedrooms, bathrooms, balconies, floor_number, total_floors,
        has_lift, gas_type, water_supply, electricity_type, generator_backup,
        bachelor_allowed, status, available_from;

    if (params.length >= 21) {
      [
        landlord_id, district, title, description, category, thana, area_address,
        size_sqft, bedrooms, bathrooms, balconies, floor_number, total_floors,
        has_lift, gas_type, water_supply, electricity_type, generator_backup,
        bachelor_allowed, status, available_from
      ] = params;
    } else {
      [
        landlord_id, title, description, category, thana, area_address,
        size_sqft, bedrooms, bathrooms, balconies, floor_number, total_floors,
        has_lift, gas_type, water_supply, electricity_type, generator_backup,
        bachelor_allowed, status, available_from
      ] = params;
      district = 'Dhaka';
    }

    const newProp = {
      id: newId,
      landlord_id: Number(landlord_id),
      district: district || 'Dhaka',
      title,
      description,
      category,
      thana,
      area_address,
      size_sqft: Number(size_sqft),
      bedrooms: Number(bedrooms),
      bathrooms: Number(bathrooms),
      balconies: Number(balconies),
      floor_number: Number(floor_number),
      total_floors: Number(total_floors),
      has_lift: has_lift ? 1 : 0,
      gas_type,
      water_supply,
      electricity_type,
      generator_backup,
      bachelor_allowed: bachelor_allowed ? 1 : 0,
      status: status || 'available',
      available_from,
      created_at: new Date().toISOString()
    };

    localStore.properties.unshift(newProp);
    saveLocalStore();
    return { insertId: newId, affectedRows: 1 };
  }

  // INSERT INTO property_costs
  if (lower.startsWith('insert into property_costs')) {
    const newId = localStore.property_costs.length > 0 ? Math.max(...localStore.property_costs.map(c => c.id)) + 1 : 1;
    const [property_id, base_rent, service_charge, est_gas_bill, est_water_bill, est_electricity_bill, advance_deposit_months] = params;
    const bRent = Number(base_rent);
    const sCharge = Number(service_charge);
    const gBill = Number(est_gas_bill);
    const wBill = Number(est_water_bill);
    const eBill = Number(est_electricity_bill);
    const totalCost = bRent + sCharge + gBill + wBill + eBill;

    const newCost = {
      id: newId,
      property_id: Number(property_id),
      base_rent: bRent,
      service_charge: sCharge,
      est_gas_bill: gBill,
      est_water_bill: wBill,
      est_electricity_bill: eBill,
      advance_deposit_months: Number(advance_deposit_months || 2),
      total_monthly_cost: totalCost
    };

    localStore.property_costs.push(newCost);
    saveLocalStore();
    return { insertId: newId, affectedRows: 1 };
  }

  // INSERT INTO property_photos
  if (lower.startsWith('insert into property_photos')) {
    const newId = localStore.property_photos.length > 0 ? Math.max(...localStore.property_photos.map(p => p.id)) + 1 : 1;
    const [property_id, photo_url, is_cover] = params;
    const newPhoto = {
      id: newId,
      property_id: Number(property_id),
      photo_url,
      is_cover: is_cover ? 1 : 0,
      created_at: new Date().toISOString()
    };
    localStore.property_photos.push(newPhoto);
    saveLocalStore();
    return { insertId: newId, affectedRows: 1 };
  }

  // UPDATE properties
  if (lower.startsWith('update properties')) {
    if (lower.includes('status = ?') && lower.includes('id = ?')) {
      const [newStatus, propId] = params;
      const prop = localStore.properties.find(p => p.id === Number(propId));
      if (prop) {
        prop.status = newStatus;
        saveLocalStore();
        return { affectedRows: 1 };
      }
    }
  }

  // DELETE FROM properties
  if (lower.startsWith('delete from properties')) {
    const propId = Number(params[0]);
    localStore.properties = localStore.properties.filter(p => p.id !== propId);
    localStore.property_costs = localStore.property_costs.filter(c => c.property_id !== propId);
    localStore.property_photos = localStore.property_photos.filter(ph => ph.property_id !== propId);
    saveLocalStore();
    return { affectedRows: 1 };
  }

  return [];
}

module.exports = {
  initDB,
  query,
  isUsingMySQL: () => useMySQL
};
