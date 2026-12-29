/**
 * NeerThikana - Safe JSON Data Store Helper
 * Provides safe, atomic read/write operations for data/store.json
 * without eval or dynamic code execution, with clear handling for
 * read-only serverless filesystems (e.g. Vercel).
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

const READ_ONLY_FS_CODES = new Set(['EROFS', 'EACCES', 'EPERM']);

class ReadOnlyStoreError extends Error {
  constructor(message = 'This deployment uses read-only storage, so changes cannot be persisted. Configure a database to save updates.') {
    super(message);
    this.name = 'ReadOnlyStoreError';
    this.code = 'READ_ONLY_STORE';
    this.statusCode = 503;
  }
}

function isReadOnlyStoreError(err) {
  return Boolean(
    err && (
      err instanceof ReadOnlyStoreError ||
      err.code === 'READ_ONLY_STORE' ||
      READ_ONLY_FS_CODES.has(err.code)
    )
  );
}

function handleWriteError(res, err, fallbackMessage = 'Server error saving data.') {
  if (isReadOnlyStoreError(err)) {
    return res.status(503).json({
      success: false,
      code: 'READ_ONLY_STORE',
      message: 'This deployment uses read-only storage, so changes cannot be persisted. Connect a persistent database to save updates.'
    });
  }
  return res.status(500).json({
    success: false,
    message: fallbackMessage
  });
}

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
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, storePath);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    if (isReadOnlyStoreError(err)) {
      throw new ReadOnlyStoreError();
    }
    throw err;
  }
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
  ReadOnlyStoreError,
  isReadOnlyStoreError,
  handleWriteError,
  readStore,
  writeStore,
  getCollection,
  nextId
};
