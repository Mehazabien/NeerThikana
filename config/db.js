/**
 * NeerThikana - Database Access Layer
 * Supports MySQL with parameterized queries and graceful fallback to safe JSON storage.
 */
const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const initialData = require('../data/initial-data');
const { storePath, readStore, writeStore } = require('../utils/store');
const { safeImageUrl, sameUserId, normalizeOwnerId } = require('../utils/security');

let pool = null;
let useMySQL = false;

const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

function ensureLocalStore() {
  if (!fs.existsSync(storePath)) {
    writeStore({
      users: [...initialData.users],
      properties: [...initialData.properties],
      property_costs: [...initialData.property_costs],
      property_photos: [...initialData.property_photos]
    });
  }
}

ensureLocalStore();

async function initDB() {
  const host = process.env.DB_HOST || '127.0.0.1';
  const port = parseInt(process.env.DB_PORT || '3306', 10);
  const user = process.env.DB_USER || 'root';
  const password = process.env.DB_PASSWORD || '';
  const database = process.env.DB_NAME || 'neerthikana_db';

  try {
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

    try {
      const [rows] = await pool.query('SELECT COUNT(*) as cnt FROM properties');
      if (rows[0].cnt === 0) {
        const seedSqlPath = path.join(__dirname, '..', 'database', 'seed.sql');
        if (fs.existsSync(seedSqlPath)) {
          const sql = fs.readFileSync(seedSqlPath, 'utf8');
          const statements = sql
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--') && !s.startsWith('USE'));
          for (const stmt of statements) {
            await pool.query(stmt);
          }
          console.log('[DB] MySQL database seeded successfully.');
        }
      }
    } catch {
      console.warn('[DB] MySQL table check skipped.');
    }
  } catch {
    useMySQL = false;
    pool = null;
    console.log('[DB] Running in persistent JSON storage mode (data/store.json).');
  }
}

// Universal parameterized query wrapper (MySQL or safe JSON fallback)
async function query(sql, params = []) {
  if (typeof sql !== 'string') {
    throw new Error('Invalid query');
  }
  const safeParams = Array.isArray(params) ? params : [];

  if (useMySQL && pool) {
    const [rows] = await pool.query(sql, safeParams);
    return rows;
  }

  return executeLocalQuery(sql, safeParams);
}

function executeLocalQuery(sql, params) {
  const localStore = readStore();
  const s = sql.trim();
  const lower = s.toLowerCase();

  // SELECT from properties
  if (lower.startsWith('select') && (lower.includes('from properties p') || lower.includes('from properties'))) {
    const costs = Array.isArray(localStore.property_costs) ? localStore.property_costs : [];
    const photos = Array.isArray(localStore.property_photos) ? localStore.property_photos : [];
    const users = Array.isArray(localStore.users) ? localStore.users : [];
    const props = Array.isArray(localStore.properties) ? localStore.properties : [];

    let list = props.map(p => {
      const cost = costs.find(c => Number(c.property_id) === Number(p.id)) || {
        base_rent: 0,
        service_charge: 0,
        est_gas_bill: 0,
        est_water_bill: 0,
        est_electricity_bill: 0,
        advance_deposit_months: 2,
        total_monthly_cost: 0
      };
      const coverPhoto = photos.find(ph => Number(ph.property_id) === Number(p.id) && ph.is_cover) ||
                         photos.find(ph => Number(ph.property_id) === Number(p.id));
      const landlord = users.find(u => sameUserId(u.id, p.landlord_id)) || null;

      return {
        ...p,
        base_rent: Number(cost.base_rent || 0),
        service_charge: Number(cost.service_charge || 0),
        est_gas_bill: Number(cost.est_gas_bill || 0),
        est_water_bill: Number(cost.est_water_bill || 0),
        est_electricity_bill: Number(cost.est_electricity_bill || 0),
        advance_deposit_months: Number(cost.advance_deposit_months || 2),
        total_monthly_cost: Number(cost.total_monthly_cost || (
          Number(cost.base_rent || 0) + Number(cost.service_charge || 0) +
          Number(cost.est_gas_bill || 0) + Number(cost.est_water_bill || 0) +
          Number(cost.est_electricity_bill || 0)
        )),
        cover_image: safeImageUrl(coverPhoto ? coverPhoto.photo_url : ''),
        landlord_name: landlord ? landlord.full_name : 'Property Owner',
        landlord_phone: landlord ? landlord.phone : ''
      };
    });

    if (lower.includes('landlord_id = ?')) {
      const lId = params[0];
      list = list.filter(item => sameUserId(item.landlord_id, lId));
    }

    if (lower.includes('where p.id = ?') || lower.includes('where id = ?') || lower.includes('p.id = ?')) {
      const pId = Number(params[0]);
      list = list.filter(item => Number(item.id) === pId);
    }

    return list;
  }

  // INSERT INTO properties
  if (lower.startsWith('insert into properties')) {
    if (!Array.isArray(localStore.properties)) localStore.properties = [];
    const newId = localStore.properties.length > 0
      ? Math.max(...localStore.properties.map(p => Number(p.id) || 0)) + 1
      : 1;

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
      landlord_id: normalizeOwnerId(landlord_id),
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
    writeStore(localStore);
    return { insertId: newId, affectedRows: 1 };
  }

  // INSERT INTO property_costs
  if (lower.startsWith('insert into property_costs')) {
    if (!Array.isArray(localStore.property_costs)) localStore.property_costs = [];
    const newId = localStore.property_costs.length > 0
      ? Math.max(...localStore.property_costs.map(c => Number(c.id) || 0)) + 1
      : 1;
    const [property_id, base_rent, service_charge, est_gas_bill, est_water_bill, est_electricity_bill, advance_deposit_months] = params;
    const bRent = Number(base_rent || 0);
    const sCharge = Number(service_charge || 0);
    const gBill = Number(est_gas_bill || 0);
    const wBill = Number(est_water_bill || 0);
    const eBill = Number(est_electricity_bill || 0);

    localStore.property_costs.push({
      id: newId,
      property_id: Number(property_id),
      base_rent: bRent,
      service_charge: sCharge,
      est_gas_bill: gBill,
      est_water_bill: wBill,
      est_electricity_bill: eBill,
      advance_deposit_months: Number(advance_deposit_months || 2),
      total_monthly_cost: bRent + sCharge + gBill + wBill + eBill
    });
    writeStore(localStore);
    return { insertId: newId, affectedRows: 1 };
  }

  // INSERT INTO property_photos
  if (lower.startsWith('insert into property_photos')) {
    if (!Array.isArray(localStore.property_photos)) localStore.property_photos = [];
    const newId = localStore.property_photos.length > 0
      ? Math.max(...localStore.property_photos.map(p => Number(p.id) || 0)) + 1
      : 1;
    const [property_id, photo_url, is_cover] = params;
    localStore.property_photos.push({
      id: newId,
      property_id: Number(property_id),
      photo_url: safeImageUrl(photo_url),
      is_cover: is_cover ? 1 : 0,
      created_at: new Date().toISOString()
    });
    writeStore(localStore);
    return { insertId: newId, affectedRows: 1 };
  }

  // UPDATE properties SET status = ? WHERE id = ?
  if (lower.startsWith('update properties') && lower.includes('status = ?') && lower.includes('id = ?')) {
    const [newStatus, propId] = params;
    const prop = (localStore.properties || []).find(p => Number(p.id) === Number(propId));
    if (prop) {
      prop.status = newStatus;
      writeStore(localStore);
      return { affectedRows: 1 };
    }
    return { affectedRows: 0 };
  }

  // DELETE FROM properties WHERE id = ?
  if (lower.startsWith('delete from properties') && lower.includes('id = ?')) {
    const propId = Number(params[0]);
    const before = (localStore.properties || []).length;
    localStore.properties = (localStore.properties || []).filter(p => Number(p.id) !== propId);
    localStore.property_costs = (localStore.property_costs || []).filter(c => Number(c.property_id) !== propId);
    localStore.property_photos = (localStore.property_photos || []).filter(ph => Number(ph.property_id) !== propId);
    writeStore(localStore);
    return { affectedRows: before - localStore.properties.length };
  }

  return [];
}

module.exports = {
  initDB,
  query,
  isUsingMySQL: () => useMySQL
};
