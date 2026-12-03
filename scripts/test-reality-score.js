const http = require('http');

function req(path, method = 'GET', body = null) {
  return new Promise((resolve, reject) => {
    const r = http.request({
      host: 'localhost',
      port: 3000,
      path,
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {}
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, json: JSON.parse(data) });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function run() {
  console.log('--- Testing NeerThikana Reality Score Feature ---\n');
  let passed = 0;
  let total = 0;

  async function check(name, fn) {
    total++;
    try {
      await fn();
      console.log('✅ PASS:', name);
      passed++;
    } catch (err) {
      console.error('❌ FAIL:', name, '->', err.message);
    }
  }

  await check('GET /api/properties preserves 107 homes, 64 districts & includes Reality Score', async () => {
    const res = await req('/api/properties');
    if (res.status !== 200 || !res.json.success) throw new Error('API failed');
    const props = res.json.data;
    if (props.length !== 107) throw new Error(`Expected 107 properties, got ${props.length}`);
    const districts = new Set(props.map(p => p.district));
    if (districts.size !== 64) throw new Error(`Expected 64 districts, got ${districts.size}`);
    const rated = props.filter(p => p.reality_score !== null);
    if (rated.length < 40) throw new Error(`Expected >= 40 rated properties, got ${rated.length}`);
    const hasBreakdown = rated.every(p => p.reality_breakdown && typeof p.reality_breakdown.gas === 'number' && typeof p.reality_breakdown.landlord === 'number');
    if (!hasBreakdown) throw new Error('Missing reality_breakdown on rated property');
    console.log(`   (${rated.length} rated properties across green/amber/red tiers)`);
  });

  await check('GET /api/properties?reality_min=4 filters only 4.0+ properties', async () => {
    const res = await req('/api/properties?reality_min=4');
    if (res.status !== 200 || !res.json.success) throw new Error('Filter failed');
    const props = res.json.data;
    if (props.length === 0) throw new Error('No 4.0+ properties found');
    const invalid = props.find(p => p.reality_score === null || p.reality_score < 4.0);
    if (invalid) throw new Error(`Found property ${invalid.id} with reality_score ${invalid.reality_score}`);
    console.log(`   (${props.length} properties with Reality Score >= 4.0)`);
  });

  await check('GET /api/properties?sort=reality_desc sorts by Highest Reality Score', async () => {
    const res = await req('/api/properties?sort=reality_desc');
    if (res.status !== 200 || !res.json.success) throw new Error('Sort failed');
    const props = res.json.data;
    for (let i = 1; i < props.length; i++) {
      const prev = props[i - 1].reality_score !== null ? props[i - 1].reality_score : -1;
      const curr = props[i].reality_score !== null ? props[i].reality_score : -1;
      if (curr > prev) throw new Error(`Sort out of order at index ${i}: ${curr} > ${prev}`);
    }
    console.log(`   (Top property #${props[0].id} has Reality Score ${props[0].reality_score})`);
  });

  await check('GET /api/properties/:id returns reality_score and 5-category breakdown', async () => {
    const res = await req('/api/properties/1');
    const d = res.json.data;
    if (!d || typeof d.reality_score !== 'number' || !d.reality_breakdown) {
      throw new Error('Property detail missing reality_score');
    }
    const keys = ['gas', 'water', 'electricity', 'security', 'landlord'];
    keys.forEach(k => {
      if (typeof d.reality_breakdown[k] !== 'number') throw new Error(`Missing category ${k}`);
    });
    console.log(`   (Property #1 Reality Score: ${d.reality_score}, Breakdown: ${JSON.stringify(d.reality_breakdown)})`);
  });

  await check('POST /api/reviews stores 5 categories & updates property reality_score', async () => {
    // Use an unrated property #107 temporarily or check math
    const before = await req('/api/reviews/property/107');
    const postRes = await req('/api/reviews', 'POST', {
      property_id: 107,
      user_name: 'QA Reality Tester',
      rating: 4,
      gas_rating: 3,
      water_rating: 5,
      electricity_rating: 4,
      security_rating: 4,
      landlord_rating: 5,
      review_text: 'Automated QA check for 5-category Reality Score persistence.'
    });
    if (postRes.status !== 201 || !postRes.json.success) {
      throw new Error('POST /api/reviews failed: ' + JSON.stringify(postRes.json));
    }
    if (postRes.json.reality_score !== 4.2) {
      throw new Error(`Expected reality_score 4.2 ((3+5+4+4+5)/5), got ${postRes.json.reality_score}`);
    }
    const after = await req('/api/reviews/property/107');
    if (after.json.data.reality_score !== 4.2 || after.json.data.total_reviews !== before.json.data.total_reviews + 1) {
      throw new Error('GET /api/reviews/property/107 did not reflect submitted review');
    }
    console.log(`   (Verified 5-category submit -> Reality Score = ${postRes.json.reality_score}/5)`);
  });

  console.log(`\n=== Reality Score Tests: ${passed}/${total} Passed ===`);
  process.exit(passed === total ? 0 : 1);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
