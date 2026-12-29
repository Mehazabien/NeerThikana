/**
 * NeerThikana - Safe JSON Data Store Helper
 * Provides safe, atomic read/write operations for data/store.json
 * without eval or dynamic code execution.
 */
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');

const ALLOWED_COLLECTIONS = new Set([
  'users',
  'properties',
  'property_costs',
  'property_photos',
  'conversations',
  'messages',
  'visit_appointments',
  'lease_agreements',
  'split_calculations',
  'reviews',
  'dmp_forms',
  'payments',
  'otp_challenges'
]);

function readStore() {
  const raw = fs.readFileSync(storePath, 'utf8');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid store format');
  }
  return parsed;
}

function writeStore(data) {
  const tmpPath = `${storePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, storePath);
}

function getCollection(store, name) {
  if (!ALLOWED_COLLECTIONS.has(name)) {
    throw new Error('Disallowed store collection');
  }
  if (!Array.isArray(store[name])) {
    store[name] = [];
  }
  return store[name];
}

function nextId(collection) {
  if (!Array.isArray(collection) || collection.length === 0) return 1;
  let max = 0;
  for (const item of collection) {
    const id = Number(item && item.id);
    if (Number.isInteger(id) && id > max) max = id;
  }
  return max + 1;
}

module.exports = {
  storePath,
  readStore,
  writeStore,
  getCollection,
  nextId
};
