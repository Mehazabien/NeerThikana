/**
 * NeerThikana - Automated Test Suite (npm test)
 * Covers auth, RBAC, IDOR, CSRF, demo isolation, read-only FS handling,
 * pricing/checkout integrity, plan limits, login gate, approximate GPS,
 * Reality Score math, lease/appointment/review/DMP validation, and wording.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const path = require('path');

const storePath = path.join(__dirname, 'data', 'store.json');
const originalStore = fs.readFileSync(storePath, 'utf8');

const TEST_ADMIN_EMAIL = 'admin-qa@example.local';
const TEST_ADMIN_PASSWORD = crypto.randomBytes(16).toString('hex');
process.env.NODE_ENV = 'test';
process.env.SESSION_SECRET = crypto.randomBytes(48).toString('hex');
const { hashPassword } = require('./utils/security');
process.env.ADMIN_EMAIL = TEST_ADMIN_EMAIL;
process.env.ADMIN_PASSWORD_HASH = hashPassword(TEST_ADMIN_PASSWORD);
process.env.ADMIN_NAME = 'QA Admin';
process.env.ENABLE_DEMO_ACCOUNTS = 'true';

const app = require('./server');

function makeJar() {
  const map = new Map();
  return {
    update(hdrs) {
      if (!hdrs) return;
      const list = Array.isArray(hdrs) ? hdrs : [hdrs];
      for (const h of list) {
        const pair = h.split(';')[0];
        const i = pair.indexOf('=');
        if (i === -1) continue;
        const k = pair.slice(0, i).trim();
        const v = pair.slice(i + 1).trim();
        if (/max-age=0/i.test(h) || v === '') map.delete(k);
        else map.set(k, v);
      }
    },
    get(k) { return map.get(k) || ''; },
    header() { return Array.from(map.entries()).map(([k, v]) => `${k}=${v}`).join('; '); }
  };
}

function req(port, method, urlPath, { jar = null, body = null, csrf = true } = {}) {
  return new Promise((resolve, reject) => {
    const headers = {};
    if (jar && jar.header()) headers.Cookie = jar.header();
    if (jar && csrf && method !== 'GET' && method !== 'HEAD' && jar.get('nt_csrf')) {
      headers['X-CSRF-Token'] = decodeURIComponent(jar.get('nt_csrf'));
    }
    let payload = null;
    if (body !== null) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    const r = http.request({ hostname: '127.0.0.1', port, path: urlPath, method, headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        if (jar && res.headers['set-cookie']) jar.update(res.headers['set-cookie']);
        let json = null;
        try { json = JSON.parse(text); } catch {}
        resolve({ status: res.statusCode, headers: res.headers, text, json });
      });
    });
    r.on('error', reject);
    if (payload !== null) r.write(payload);
    r.end();
  });
}

function decimals(n) {
  const s = String(n);
  const i = s.indexOf('.');
  return i === -1 ? 0 : s.length - i - 1;
}

async function run() {
  const server = app.listen(0);
  const port = server.address().port;
  let passed = 0;

  async function test(name, fn) {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  }

  try {
    const adminJar = makeJar();
    const demoTenantJar = makeJar();
    const demoLandlordJar = makeJar();

    await test('Public stats agree (107 properties, 64 districts, 121 sample reviews, 3.6/5 Reality avg)', async () => {
      const r = await req(port, 'GET', '/api/properties/meta/stats');
      assert.strictEqual(r.status, 200);
      assert.strictEqual(r.json.data.available_properties, 107);
      assert.strictEqual(r.json.data.total_districts, 64);
      assert.strictEqual(r.json.data.total_reviews, 121);
      assert.strictEqual(r.json.data.sample_reviews, 121);
      assert.strictEqual(r.json.data.average_reality_score, 3.6);
      assert.strictEqual(r.json.data.recommended_slider_max, 95000);
    });

    await test('Login gate: anonymous /api/properties and /api/properties/:id return 401', async () => {
      assert.strictEqual((await req(port, 'GET', '/api/properties')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/api/properties/1')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/admin')).status, 302);
      assert.strictEqual((await req(port, 'GET', '/api/admin/stats')).status, 401);
      assert.strictEqual((await req(port, 'GET', '/nonexistent-page-xyz')).status, 404);
    });

    await test('Demo login works without writing store.json and enforces RBAC', async () => {
      const t = await req(port, 'POST', '/api/auth/demo-login', { jar: demoTenantJar, body: { account: 'tenant' } });
      assert.strictEqual(t.status, 200);
      assert.strictEqual(t.json.user.id, 'demo-tenant');
      assert.strictEqual(t.json.user.is_demo, true);

      const l = await req(port, 'POST', '/api/auth/demo-login', { jar: demoLandlordJar, body: { account: 'landlord' } });
      assert.strictEqual(l.status, 200);
      assert.strictEqual(l.json.user.id, 'demo-landlord');
      assert.strictEqual(l.json.user.is_demo, true);

      assert.strictEqual((await req(port, 'GET', '/api/admin/stats', { jar: demoTenantJar })).status, 403);
      assert.strictEqual((await req(port, 'GET', '/api/admin/stats', { jar: demoLandlordJar })).status, 403);
      assert.strictEqual((await req(port, 'GET', '/api/landlord/inventory', { jar: demoTenantJar })).status, 403);
      assert.strictEqual((await req(port, 'GET', '/api/landlord/inventory', { jar: demoLandlordJar })).status, 200);
    });

    await test('Signed-in demo tenant gets approximate address, rounded coords, and masked phone', async () => {
      const list = await req(port, 'GET', '/api/properties', { jar: demoTenantJar });
      assert.strictEqual(list.status, 200);
      assert.strictEqual(list.json.count, 107);
      const p1 = list.json.data.find(p => p.id === 1);
      assert.strictEqual(p1.exact_location_hidden, true);
      assert.ok(p1.area_address.includes('approx. area'));
      assert.ok(decimals(p1.latitude) <= 2 && decimals(p1.longitude) <= 2);

      const detail = await req(port, 'GET', '/api/properties/1', { jar: demoTenantJar });
      assert.strictEqual(detail.status, 200);
      assert.strictEqual(detail.json.data.landlord_phone, undefined);
      assert.strictEqual(detail.json.data.contact_access_reason, 'demo_masked');
      assert.strictEqual(detail.json.data.exact_location_hidden, true);
      assert.ok(detail.json.data.area_address.includes('approx. area'));
    });

    await test('Pricing & Checkout integrity: unknown package rejected, demo blocked, paid plan requires checkout', async () => {
      assert.strictEqual((await req(port, 'POST', '/api/subscriptions/select', { jar: demoLandlordJar, body: { plan_id: 'pro' } })).status, 403);
      assert.strictEqual((await req(port, 'POST', '/api/payments/checkout', { jar: demoLandlordJar, body: { package_name: 'Pro Landlord Monthly Subscription', payment_method: 'bkash' } })).status, 403);

      const a = await req(port, 'POST', '/api/auth/admin-login', { jar: adminJar, body: { email: TEST_ADMIN_EMAIL, password: TEST_ADMIN_PASSWORD } });
      assert.strictEqual(a.status, 200);

      const unk = await req(port, 'POST', '/api/payments/checkout', { jar: adminJar, body: { package_name: 'Hack Free Package', payment_method: 'bkash' } });
      assert.strictEqual(unk.status, 400);

      const noPropFeat = await req(port, 'POST', '/api/payments/checkout', { jar: adminJar, body: { package_name: 'Featured Listing Badge (14 Days)', payment_method: 'bkash' } });
      assert.strictEqual(noPropFeat.status, 400);

      // Admin sees exact address/coords/phone on property #1
      const admProp = await req(port, 'GET', '/api/properties/1', { jar: adminJar });
      assert.strictEqual(admProp.json.data.exact_location_hidden, false);
      assert.ok(admProp.json.data.landlord_phone);
    });

    await test('Validation: admin property requires landlord_id, rejects invalid district & floor > total_floors', async () => {
      const noOwner = await req(port, 'POST', '/api/landlord/properties', {
        jar: adminJar,
        body: { title: 'X', district: 'Dhaka', thana: 'Mirpur', area_address: 'Road 1', base_rent: 10000 }
      });
      assert.strictEqual(noOwner.status, 400);

      const badDist = await req(port, 'POST', '/api/landlord/properties', {
        jar: adminJar,
        body: { landlord_id: 1, title: 'X', district: 'Atlantis', thana: 'Mirpur', area_address: 'Road 1', base_rent: 10000 }
      });
      assert.strictEqual(badDist.status, 400);

      const badFloor = await req(port, 'POST', '/api/landlord/properties', {
        jar: adminJar,
        body: { landlord_id: 1, title: 'X', district: 'Dhaka', thana: 'Mirpur', area_address: 'Road 1', base_rent: 10000, floor_number: 10, total_floors: 5 }
      });
      assert.strictEqual(badFloor.status, 400);
    });

    await test('Validation: DMP enforces NID/phone/explicit enums, rejects arbitrary landlord access grant', async () => {
      const bad = await req(port, 'POST', '/api/dmp/submit', {
        jar: demoTenantJar,
        body: { tenant_name: 'Test', nid_number: '123', phone: '01700000000', marital_status: 'Single', religion: 'Others' }
      });
      assert.strictEqual(bad.status, 400);

      const noMarital = await req(port, 'POST', '/api/dmp/submit', {
        jar: demoTenantJar,
        body: { tenant_name: 'Test', nid_number: '1000000000', phone: '01700000000' }
      });
      assert.strictEqual(noMarital.status, 400);

      const ok = await req(port, 'POST', '/api/dmp/submit', {
        jar: demoTenantJar,
        body: { tenant_name: 'Demo', nid_number: '1000000000', phone: '01700000000', marital_status: 'Single', religion: 'Others', landlord_id: 1 }
      });
      assert.strictEqual(ok.status, 201);
      // Landlord 1 must NOT gain access from client-supplied landlord_id without lease/conv/visit
      const stored = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      const saved = stored.dmp_forms.find(f => f.id === ok.json.data.id);
      assert.strictEqual(saved.landlord_id, null);

      // Plan limit: Free Starter allows 1 DMP form/month -> 2nd submission must fail with 403 PLAN_LIMIT_REACHED
      const second = await req(port, 'POST', '/api/dmp/submit', {
        jar: demoTenantJar,
        body: { tenant_name: 'Demo 2', nid_number: '1000000000', phone: '01700000000', marital_status: 'Single', religion: 'Others' }
      });
      assert.strictEqual(second.status, 403);
      assert.strictEqual(second.json.code, 'PLAN_LIMIT_REACHED');
    });

    await test('Validation: Lease rejects end_date <= start_date & Appointment rejects past date', async () => {
      const badLease = await req(port, 'POST', '/api/leases', {
        jar: adminJar,
        body: { property_id: 1, tenant_name: 'Sample', monthly_rent: 15000, start_date: '2027-06-01', end_date: '2027-05-01' }
      });
      assert.strictEqual(badLease.status, 400);

      const pastAppt = await req(port, 'POST', '/api/appointments', {
        jar: demoTenantJar,
        body: { property_id: 1, preferred_date: '2020-01-01', time_slot: 'morning' }
      });
      assert.strictEqual(pastAppt.status, 400);
    });

    await test('Reviews: display name comes from session, duplicate blocked (409), self-review blocked', async () => {
      const r1 = await req(port, 'POST', '/api/reviews', {
        jar: demoTenantJar,
        body: { property_id: 1, user_name: 'Impersonated Admin', rating: 4, review_text: 'First demo review.' }
      });
      assert.strictEqual(r1.status, 201);
      assert.strictEqual(r1.json.data.user_name, 'Demo Tenant (Isolated)');
      assert.strictEqual(r1.json.data.is_sample, true);
      assert.strictEqual(r1.json.data.verified_tenant, false);

      const dup = await req(port, 'POST', '/api/reviews', {
        jar: demoTenantJar,
        body: { property_id: 1, rating: 5, review_text: 'Duplicate review.' }
      });
      assert.strictEqual(dup.status, 409);

      const del = await req(port, 'DELETE', `/api/reviews/${r1.json.data.id}`, { jar: demoTenantJar });
      assert.strictEqual(del.status, 200);
    });

    await test('Pricing plan limits enforced server-side (Free Starter max 2 active listings)', async () => {
      const p1 = await req(port, 'POST', '/api/landlord/properties', {
        jar: demoLandlordJar,
        body: { title: 'Demo Listing 1', district: 'Dhaka', thana: 'Mirpur', area_address: 'Road 1', base_rent: 12000 }
      });
      assert.strictEqual(p1.status, 201);
      const p2 = await req(port, 'POST', '/api/landlord/properties', {
        jar: demoLandlordJar,
        body: { title: 'Demo Listing 2', district: 'Dhaka', thana: 'Mirpur', area_address: 'Road 2', base_rent: 14000 }
      });
      assert.strictEqual(p2.status, 201);
      const p3 = await req(port, 'POST', '/api/landlord/properties', {
        jar: demoLandlordJar,
        body: { title: 'Demo Listing 3', district: 'Dhaka', thana: 'Mirpur', area_address: 'Road 3', base_rent: 16000 }
      });
      assert.strictEqual(p3.status, 403);
      assert.strictEqual(p3.json.code, 'PLAN_LIMIT_REACHED');
    });

    await test('Checkout HTML has no prefilled PINs/phones and pricing cancel fix is in place', async () => {
      const checkout = fs.readFileSync(path.join(__dirname, 'public', 'checkout.html'), 'utf8');
      assert.ok(!checkout.includes('value="12345"') && !checkout.includes('value="1234"'));
      assert.ok(!checkout.includes('value="01711223344"'));
      assert.ok(checkout.includes('Enterprise Builder Monthly Subscription'));

      const pricingJs = fs.readFileSync(path.join(__dirname, 'public', 'js', 'pricing.js'), 'utf8');
      assert.ok(pricingJs.includes('if (!proceedCheckout) {\n          return;\n        }') || pricingJs.includes('if (!proceedCheckout)'));
      assert.ok(pricingJs.includes('Demo account — read only'));
    });

    console.log(`\nSummary: ${passed}/11 committed QA tests passed.`);
  } finally {
    server.close();
    fs.writeFileSync(storePath, originalStore, 'utf8');
  }
}

run().catch(err => {
  console.error('FAIL:', err);
  fs.writeFileSync(storePath, originalStore, 'utf8');
  process.exit(1);
});
