const fs = require('fs');
const path = require('path');
const initialData = require('./data/initial-data');

let sql = `-- ============================================================================
-- NeerThikana (নীরঠিকানা) - Nationwide Master Seed Dataset (All 64 Districts)
-- Total Properties: ${initialData.properties.length}
-- ============================================================================

USE neerthikana_db;

-- 1. Seed Users
INSERT INTO users (id, full_name, email, password_hash, phone, role) VALUES
(1, 'Kabir Chowdhury', 'kabir@dhakahomes.com', 'demo_hash_123', '01711223344', 'landlord'),
(2, 'Nasreen Sultana', 'nasreen@dhakahomes.com', 'demo_hash_123', '01819334455', 'landlord'),
(3, 'Tanvir Ahmed', 'tanvir@dhakahomes.com', 'demo_hash_123', '01912445566', 'landlord'),
(4, 'Rahimul Islam (Tenant)', 'rahim@gmail.com', 'demo_hash_123', '01671998877', 'tenant')
ON DUPLICATE KEY UPDATE full_name=VALUES(full_name);\n\n`;

sql += `-- 2. Seed Properties (${initialData.properties.length} listings across 64 districts)\n`;
sql += `INSERT INTO properties (id, landlord_id, district, title, description, category, thana, area_address, size_sqft, bedrooms, bathrooms, balconies, floor_number, total_floors, has_lift, gas_type, water_supply, electricity_type, generator_backup, bachelor_allowed, status, available_from) VALUES\n`;

const propValues = initialData.properties.map(p => {
  const desc = p.description.replace(/'/g, "\\'");
  const title = p.title.replace(/'/g, "\\'");
  const addr = p.area_address.replace(/'/g, "\\'");
  return `(${p.id}, ${p.landlord_id}, '${p.district}', '${title}', '${desc}', '${p.category}', '${p.thana}', '${addr}', ${p.size_sqft}, ${p.bedrooms}, ${p.bathrooms}, ${p.balconies}, ${p.floor_number}, ${p.total_floors}, ${p.has_lift ? 'TRUE' : 'FALSE'}, '${p.gas_type}', '${p.water_supply}', '${p.electricity_type}', '${p.generator_backup}', ${p.bachelor_allowed ? 'TRUE' : 'FALSE'}, '${p.status}', '${p.available_from}')`;
});
sql += propValues.join(',\n') + '\nON DUPLICATE KEY UPDATE title=VALUES(title);\n\n';

sql += `-- 3. Seed Property Costs (Itemized utilities)\n`;
sql += `INSERT INTO property_costs (id, property_id, base_rent, service_charge, est_gas_bill, est_water_bill, est_electricity_bill, advance_deposit_months) VALUES\n`;
const costValues = initialData.property_costs.map(c => {
  return `(${c.id}, ${c.property_id}, ${c.base_rent.toFixed(2)}, ${c.service_charge.toFixed(2)}, ${c.est_gas_bill.toFixed(2)}, ${c.est_water_bill.toFixed(2)}, ${c.est_electricity_bill.toFixed(2)}, ${c.advance_deposit_months})`;
});
sql += costValues.join(',\n') + '\nON DUPLICATE KEY UPDATE base_rent=VALUES(base_rent);\n\n';

sql += `-- 4. Seed Property Photos\n`;
sql += `INSERT INTO property_photos (id, property_id, photo_url, is_cover) VALUES\n`;
const photoValues = initialData.property_photos.map(ph => {
  return `(${ph.id}, ${ph.property_id}, '${ph.photo_url}', ${ph.is_cover ? 'TRUE' : 'FALSE'})`;
});
sql += photoValues.join(',\n') + '\nON DUPLICATE KEY UPDATE photo_url=VALUES(photo_url);\n';

fs.writeFileSync(path.join(__dirname, 'database', 'seed.sql'), sql, 'utf8');
console.log('Seed SQL file updated with ' + initialData.properties.length + ' properties.');
