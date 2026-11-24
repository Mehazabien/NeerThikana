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

async function verify() {
  console.log('--- Verifying NeerThikana Nationwide Expansion ---');
  
  const meta = await get('/api/properties/meta/districts');
  console.log('1. Total Districts in Database:', meta.total_districts, 'of 64');
  console.log('   All 64 districts covered?', meta.total_districts === 64 ? 'YES' : 'NO');

  const allProps = await get('/api/properties');
  console.log('2. Total Homes Listed across Bangladesh:', allProps.count);

  const ctg = await get('/api/properties?location=Chattogram');
  console.log('3. Chattogram Listings:', ctg.count);

  const sylhet = await get('/api/properties?location=Sylhet');
  console.log('4. Sylhet Listings:', sylhet.count);

  const rajshahi = await get('/api/properties?location=Rajshahi');
  console.log('5. Rajshahi Listings:', rajshahi.count);

  const mirpur = await get('/api/properties?location=Dhaka - Mirpur');
  console.log('6. Dhaka - Mirpur Sub-Area Listings:', mirpur.count);

  const smallDistrict = await get('/api/properties?location=Panchagarh');
  console.log('7. Panchagarh (Northernmost District) Listing:', smallDistrict.data[0].title, '| Rent:', smallDistrict.data[0].total_monthly_cost);

  let costMismatches = 0;
  allProps.data.forEach(p => {
    const calc = Number(p.base_rent) + Number(p.service_charge) + Number(p.est_gas_bill) + Number(p.est_water_bill) + Number(p.est_electricity_bill);
    if (Math.abs(calc - Number(p.total_monthly_cost)) > 0.01) costMismatches++;
  });
  console.log('8. Total Monthly Cost Calculation Accuracy (Rent + Utilities):', costMismatches === 0 ? '100% PERFECT across all properties' : `${costMismatches} mismatches`);
}

verify().catch(console.error);
