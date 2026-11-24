const http = require('http');

function get(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:3000${path}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

function patch(path, body) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(body);
    const req = http.request(`http://localhost:3000${path}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function run() {
  console.log('Testing NeerThikana API endpoints:');
  const health = await get('/api/health');
  console.log('1. Health check:', health.status, '| City:', health.city);

  const allProps = await get('/api/properties');
  console.log('2. All properties count:', allProps.count);

  const under20k = await get('/api/properties?max_total_cost=20000');
  console.log('3. Properties with Total Cost <= 20,000 BDT:', under20k.count);
  under20k.data.forEach(p => {
    console.log(`   - ${p.title} (Total: ৳${p.total_monthly_cost}/mo)`);
  });

  const toggle = await patch('/api/landlord/properties/1/status', { status: 'rented' });
  console.log('4. Landlord toggle status property 1:', toggle.message);

  const inventory = await get('/api/landlord/inventory');
  console.log('5. Landlord inventory stats:', inventory.stats);

  // Restore property 1 to available
  await patch('/api/landlord/properties/1/status', { status: 'available' });
  console.log('6. Restored property 1 to available.');
}

run().catch(console.error);
