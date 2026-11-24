const http = require('http');

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(body);
          resolve({ status: res.statusCode, data: json, raw: body });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('--- Starting NeerThikana Final Phase 2 Feature Tests ---\n');
  let passed = 0;
  let total = 0;

  async function check(desc, fn) {
    total++;
    try {
      await fn();
      console.log(`✅ PASS: ${desc}`);
      passed++;
    } catch (err) {
      console.error(`❌ FAIL: ${desc} -> ${err.message}`);
    }
  }

  // 1. Health check & 107 homes across 64 districts check
  await check('Properties count (107 homes & 64 districts preserved)', async () => {
    const res = await request({ host: 'localhost', port: 3000, path: '/api/properties', method: 'GET' });
    if (res.status !== 200 || !res.data.success) throw new Error('API failed');
    const props = res.data.data;
    if (props.length < 107) throw new Error(`Expected at least 107 properties, got ${props.length}`);
    const districts = new Set(props.map(p => p.district));
    if (districts.size < 64) throw new Error(`Expected 64 districts, got ${districts.size}`);
    console.log(`   (Confirmed: ${props.length} homes across ${districts.size} districts)`);
  });

  // 2. DMP Police Form submission & retrieval
  let submittedDmpId = null;
  await check('DMP Police Verification Form submission (Feature 1)', async () => {
    const payload = {
      tenant_name: 'Test Tenant Rahim',
      father_name: 'Father Rafiq',
      mother_name: 'Mother Rokeya',
      dob: '1995-01-01',
      marital_status: 'Married',
      religion: 'Islam',
      nid_number: '19951234567890123',
      phone: '01799887766',
      perm_village: 'Test Village',
      perm_post: 'Test Post',
      perm_thana: 'Sadar',
      perm_district: 'Bogura',
      rent_flat: 'Flat 3A',
      rent_holding: 'House 12',
      rent_road: 'Road 5',
      rent_thana: 'Mirpur',
      rent_district: 'Dhaka',
      landlord_name: 'Karim Ullah',
      landlord_phone: '01711223344',
      family_members: [
        { name: 'Nusrat Test', age: '26', relation: 'Wife', occupation: 'Teacher', phone: '01712000000' }
      ]
    };

    const res = await request({
      host: 'localhost',
      port: 3000,
      path: '/api/dmp/submit',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, payload);

    if (res.status !== 201 || !res.data.success || !res.data.data.ref_code) {
      throw new Error('DMP submission failed: ' + JSON.stringify(res.data));
    }
    submittedDmpId = res.data.data.id;
    console.log(`   (Submitted Ref: ${res.data.data.ref_code}, ID: ${submittedDmpId})`);
  });

  await check('DMP Police Verification retrieval for printable view', async () => {
    const res = await request({ host: 'localhost', port: 3000, path: `/api/dmp/${submittedDmpId || 1}`, method: 'GET' });
    if (res.status !== 200 || !res.data.success || !res.data.data.tenant_name) {
      throw new Error('Could not retrieve DMP form');
    }
  });

  // 3. Demo Payment Gateway checkout & promotion
  await check('Demo Payment Checkout & Listing Promotion (Feature 2)', async () => {
    const payload = {
      property_id: 1,
      package_name: 'Featured Listing Promotion (14 Days)',
      amount: 499,
      payment_method: 'bkash',
      account_number: '01711223344'
    };

    const res = await request({
      host: 'localhost',
      port: 3000,
      path: '/api/payments/checkout',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, payload);

    if (res.status !== 200 || !res.data.success || !res.data.data.trx_id) {
      throw new Error('Checkout failed: ' + JSON.stringify(res.data));
    }
    if (!res.data.data.trx_id.startsWith('BKH')) throw new Error('Invalid bKash trx_id prefix');
    console.log(`   (Generated Demo TrxID: ${res.data.data.trx_id}, Status: ${res.data.data.status})`);
  });

  // 4. Demo Phone OTP Login
  let demoOtpCode = null;
  await check('Demo OTP Generation (Feature 3)', async () => {
    const res = await request({
      host: 'localhost',
      port: 3000,
      path: '/api/auth/send-otp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, { phone: '01711998877' });

    if (res.status !== 200 || !res.data.success || !res.data.demo_otp) {
      throw new Error('OTP send failed: ' + JSON.stringify(res.data));
    }
    demoOtpCode = res.data.demo_otp;
    console.log(`   (Generated Demo Code: ${demoOtpCode})`);
  });

  await check('Demo OTP Verification & Login Token', async () => {
    const res = await request({
      host: 'localhost',
      port: 3000,
      path: '/api/auth/verify-otp',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, {
      phone: '01711998877',
      otp: demoOtpCode,
      role: 'tenant'
    });

    if (res.status !== 200 || !res.data.success || !res.data.token || !res.data.user) {
      throw new Error('OTP verification failed: ' + JSON.stringify(res.data));
    }
    console.log(`   (Logged in as: ${res.data.user.full_name}, Role: ${res.data.user.role})`);
  });

  // 5. Landlord Subscriptions & Pricing Plans
  await check('Subscription Plans List & Current Plan (Feature 4)', async () => {
    const res = await request({ host: 'localhost', port: 3000, path: '/api/subscriptions/plans', method: 'GET' });
    if (res.status !== 200 || !res.data.success || res.data.data.length < 3) {
      throw new Error('Could not load 3 subscription plans');
    }

    const curr = await request({ host: 'localhost', port: 3000, path: '/api/subscriptions/current?user_id=1', method: 'GET' });
    if (curr.status !== 200 || !curr.data.success || !curr.data.data.plan) {
      throw new Error('Could not load current subscription plan');
    }
  });

  await check('Subscription Plan Selection / Upgrade', async () => {
    const res = await request({
      host: 'localhost',
      port: 3000,
      path: '/api/subscriptions/select',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, { user_id: 1, plan_id: 'pro' });

    if (res.status !== 200 || !res.data.success || res.data.data.plan.id !== 'pro') {
      throw new Error('Could not select Pro plan: ' + JSON.stringify(res.data));
    }
    console.log(`   (Active Plan upgraded to: ${res.data.data.plan.name})`);
  });

  // 6. Verify Page Routes HTTP Status
  await check('All new frontend page routes return HTTP 200', async () => {
    const routes = [
      '/', '/search', '/map', '/messages', '/appointments', '/leases',
      '/calculator', '/admin', '/inventory', '/dmp-form', '/dmp-view?id=1',
      '/checkout', '/payment-success', '/login', '/pricing'
    ];

    for (const route of routes) {
      const res = await request({ host: 'localhost', port: 3000, path: route, method: 'GET' });
      if (res.status !== 200) throw new Error(`Route ${route} returned status ${res.status}`);
    }
    console.log(`   (All ${routes.length} pages verified HTTP 200 OK)`);
  });

  console.log(`\n========================================`);
  console.log(`  Tests Completed: ${passed}/${total} Passed`);
  console.log(`========================================\n`);

  if (passed === total) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
