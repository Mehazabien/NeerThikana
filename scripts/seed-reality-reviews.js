/**
 * NeerThikana - Seed Realistic 5-Category Tenant Reviews (Reality Score Data)
 * Adds 2-3 reviews each across 50+ properties nationwide with authentic regional patterns.
 */
const fs = require('fs');
const path = require('path');

const storePath = path.join(__dirname, '..', 'data', 'store.json');
const store = JSON.parse(fs.readFileSync(storePath, 'utf8'));

const reviewers = [
  'Nafis Fuad', 'Sabbir Hossain', 'Dr. Zubair Rahman', 'Tariqul Islam',
  'Fahim Morshed', 'Mehedi Hasan', 'Tanvir Hossain', 'Rafiqul Karim',
  'Nusrat Jahan', 'Mahmudul Hasan', 'Farhana Yasmin', 'Ashraful Alam',
  'Sadia Afrin', 'Imran Chowdhury', 'Kamrul Islam', 'Tania Sultana',
  'Rashedul Bari', 'Shafiqur Rahman', 'Tasnim Tabassum', 'Mushfiqur Rahim',
  'Anisur Rahman', 'Nabila Chowdhury', 'Rezaul Karim', 'Samira Akter'
];

// Property profiles for 52 properties covering Dhaka + all divisions
const seedProfiles = [
  // Dhaka Newer / High-Quality (Green 4.2 - 4.8)
  { id: 1, gas: 4, water: 4, elec: 4, sec: 4, land: 5, tier: 'high' },
  { id: 2, gas: 4, water: 5, elec: 5, sec: 5, land: 5, tier: 'high' },
  { id: 3, gas: 5, water: 5, elec: 4, sec: 5, land: 4, tier: 'high' },
  { id: 4, gas: 4, water: 4, elec: 4, sec: 4, land: 4, tier: 'high' },
  { id: 5, gas: 4, water: 5, elec: 5, sec: 5, land: 5, tier: 'high' },
  { id: 7, gas: 3, water: 4, elec: 4, sec: 4, land: 4, tier: 'mid' },
  { id: 8, gas: 4, water: 5, elec: 5, sec: 5, land: 4, tier: 'high' },
  { id: 9, gas: 5, water: 5, elec: 5, sec: 5, land: 5, tier: 'high' },
  { id: 10, gas: 4, water: 5, elec: 5, sec: 5, land: 4, tier: 'high' },
  { id: 14, gas: 4, water: 4, elec: 4, sec: 5, land: 4, tier: 'high' },

  // Dhaka Older / Mixed Areas (Amber 3.0 - 3.8 & Red < 3.0)
  { id: 6, gas: 2, water: 3, elec: 3, sec: 3, land: 3, tier: 'low' },    // Jatrabari (~2.8 Red)
  { id: 11, gas: 2, water: 3, elec: 3, sec: 3, land: 4, tier: 'mid' },   // Badda (~3.2 Amber)
  { id: 12, gas: 2, water: 3, elec: 2, sec: 3, land: 3, tier: 'low' },   // Old Dhaka (~2.6 Red)
  { id: 13, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },   // Khilgaon (~3.6 Amber)
  { id: 15, gas: 2, water: 3, elec: 3, sec: 3, land: 3, tier: 'low' },   // Motijheel (~2.8 Red)

  // Dhaka Metro Belt (Gazipur & Narayanganj)
  { id: 16, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 17, gas: 3, water: 3, elec: 3, sec: 3, land: 3, tier: 'mid' },
  { id: 18, gas: 2, water: 3, elec: 2, sec: 3, land: 3, tier: 'low' },   // Konabari industrial (~2.6 Red)
  { id: 19, gas: 4, water: 4, elec: 4, sec: 4, land: 4, tier: 'high' },  // Chashara (~4.0 Green)
  { id: 20, gas: 2, water: 3, elec: 2, sec: 3, land: 3, tier: 'low' },   // Fatullah (~2.6 Red)
  { id: 22, gas: 4, water: 4, elec: 3, sec: 4, land: 5, tier: 'high' },  // Tangail (~4.0 Green)
  { id: 27, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },

  // Chattogram & Cox's Bazar & Cumilla
  { id: 32, gas: 4, water: 4, elec: 5, sec: 5, land: 4, tier: 'high' },  // Agrabad
  { id: 33, gas: 4, water: 5, elec: 4, sec: 5, land: 5, tier: 'high' },  // Panchlaish
  { id: 34, gas: 5, water: 5, elec: 5, sec: 5, land: 5, tier: 'high' },  // Khulshi
  { id: 35, gas: 3, water: 3, elec: 4, sec: 4, land: 4, tier: 'mid' },   // Halishahar
  { id: 36, gas: 3, water: 4, elec: 3, sec: 3, land: 4, tier: 'mid' },   // Chawkbazar CTG
  { id: 37, gas: 4, water: 4, elec: 4, sec: 5, land: 4, tier: 'high' },  // Nasirabad
  { id: 39, gas: 2, water: 3, elec: 3, sec: 3, land: 3, tier: 'low' },   // Kotwali old town (~2.8 Red)
  { id: 40, gas: 4, water: 4, elec: 4, sec: 5, land: 4, tier: 'high' },  // Cox's Bazar
  { id: 41, gas: 4, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 43, gas: 4, water: 4, elec: 4, sec: 4, land: 5, tier: 'high' },  // Cumilla
  { id: 46, gas: 4, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 48, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },

  // Sylhet Division
  { id: 54, gas: 4, water: 4, elec: 4, sec: 4, land: 5, tier: 'high' },  // Zindabazar
  { id: 55, gas: 4, water: 5, elec: 4, sec: 5, land: 4, tier: 'high' },  // Amberkhana
  { id: 56, gas: 4, water: 5, elec: 4, sec: 5, land: 5, tier: 'high' },  // Shahjalal Uposhohor
  { id: 58, gas: 4, water: 5, elec: 4, sec: 4, land: 5, tier: 'high' },  // Kumarpara
  { id: 59, gas: 4, water: 5, elec: 3, sec: 4, land: 5, tier: 'high' },  // Sreemangal

  // Rajshahi, Khulna, Barishal, Rangpur, Mymensingh divisions
  { id: 62, gas: 4, water: 5, elec: 4, sec: 5, land: 5, tier: 'high' },
  { id: 64, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 68, gas: 4, water: 4, elec: 4, sec: 4, land: 4, tier: 'high' },
  { id: 72, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 75, gas: 4, water: 4, elec: 3, sec: 4, land: 5, tier: 'high' },
  { id: 79, gas: 3, water: 3, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 83, gas: 4, water: 4, elec: 4, sec: 4, land: 4, tier: 'high' },
  { id: 87, gas: 3, water: 4, elec: 3, sec: 4, land: 3, tier: 'mid' },
  { id: 91, gas: 4, water: 4, elec: 3, sec: 4, land: 5, tier: 'high' },
  { id: 95, gas: 2, water: 3, elec: 3, sec: 3, land: 3, tier: 'low' },
  { id: 99, gas: 4, water: 4, elec: 4, sec: 4, land: 4, tier: 'high' },
  { id: 103, gas: 3, water: 4, elec: 3, sec: 4, land: 4, tier: 'mid' },
  { id: 106, gas: 4, water: 5, elec: 4, sec: 5, land: 4, tier: 'high' }
];

function clamp(n) {
  return Math.max(1, Math.min(5, Math.round(n)));
}

function makeComment(prop, tier, idx) {
  const area = `${prop.thana}, ${prop.district}`;
  if (tier === 'high') {
    const comments = [
      `Stayed here over 10 months in ${area}. Water pressure is steady 24/7, building gate security is attentive, and ${prop.gas_type === 'titas_line' ? 'Titas gas line flows consistently' : 'the caretaker arranges LPG cylinders smoothly'}. Landlord never adds unexpected fees.`,
      `Very quiet residential pocket in ${area}. Minimal load-shedding impact thanks to reliable backup, clean staircase, and very cooperative house owner.`,
      `Great ventilation and honest utility billing. What you see on NeerThikana is genuinely what you pay every month.`
    ];
    return comments[idx % comments.length];
  }
  if (tier === 'mid') {
    const comments = [
      `Decent flat in ${area} for the budget. Water supply and security are good, though ${prop.gas_type === 'titas_line' ? 'gas pressure dips slightly between 11 AM and 2 PM' : 'cooking relies on LPG cylinder refills'} and summer load-shedding needs IPS.`,
      `Lived here for 6 months. Building landlord is polite and quick with plumbing fixes, though evening road traffic near ${prop.thana} can be busy.`,
      `Fair monthly value overall. Water is clean, caretaker is helpful, and utility receipts are shared every month.`
    ];
    return comments[idx % comments.length];
  }
  const comments = [
    `Photos look freshly painted, but living reality in ${area} has challenges: gas pressure drops sharply during winter mornings and afternoon load-shedding lasts 2-3 hours without full flat backup.`,
    `Honest heads up for future tenants in ${area}: water pump scheduling requires storing water in the evening, and gas stove pressure is weak around noon.`,
    `Location is convenient for work, though street noise is noticeable and electricity voltage fluctuates during peak summer.`
  ];
  return comments[idx % comments.length];
}

// Preserve authentic manually added reviews on property 1 (upgrade with category ratings)
const existingCleanReviews = (store.reviews || [])
  .filter(r => !String(r.review_text || '').includes('Stayed here over 10 months'))
  .map((r, i) => ({
    ...r,
    gas_rating: r.gas_rating || clamp(r.rating),
    water_rating: r.water_rating || clamp(r.rating),
    electricity_rating: r.electricity_rating || clamp(r.rating),
    security_rating: r.security_rating || clamp(r.rating),
    landlord_rating: r.landlord_rating || clamp(r.rating)
  }));

// Keep track of property IDs already having reviews, and build new seeded reviews
const newReviews = [...existingCleanReviews];
let nextId = newReviews.length > 0 ? Math.max(...newReviews.map(r => r.id)) + 1 : 1;

const propMap = new Map(store.properties.map(p => [Number(p.id), p]));

seedProfiles.forEach((prof, pIdx) => {
  const prop = propMap.get(prof.id);
  if (!prop) return;

  // Check existing reviews for this property
  const existingCount = newReviews.filter(r => Number(r.property_id) === prof.id).length;
  const targetCount = (prof.id % 3 === 0) ? 3 : 2;
  const needed = Math.max(0, targetCount - existingCount);

  for (let i = 0; i < needed; i++) {
    // Small realistic variation per review around property's true living condition
    const deltaA = ((pIdx + i) % 3 === 0) ? 0 : ((pIdx + i) % 2 === 0 ? 1 : -1);
    const deltaB = ((pIdx + i) % 2 === 0) ? 0 : -1;

    const g = clamp(prof.gas + (prof.tier === 'low' ? 0 : deltaB));
    const w = clamp(prof.water + (i === 1 && prof.tier === 'high' ? 0 : deltaB));
    const e = clamp(prof.elec + deltaA * (prof.tier === 'high' ? 0 : 1));
    const s = clamp(prof.sec + (prof.tier === 'high' ? 0 : deltaB));
    const l = clamp(prof.land + deltaA * (prof.tier === 'low' ? 0 : 1));
    const overall = clamp(Math.round((g + w + e + s + l) / 5));

    const reviewerName = reviewers[(pIdx * 3 + i) % reviewers.length];
    const dayOffset = 2 + ((pIdx * 2 + i * 5) % 45);
    const createdAt = new Date(Date.now() - dayOffset * 86400000).toISOString();

    newReviews.push({
      id: nextId++,
      property_id: prof.id,
      user_name: reviewerName,
      user_role: 'Verified Tenant',
      rating: overall,
      gas_rating: g,
      water_rating: w,
      electricity_rating: e,
      security_rating: s,
      landlord_rating: l,
      review_text: makeComment(prop, prof.tier, i),
      created_at: createdAt
    });
  }
});

// Sort newest first
newReviews.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
store.reviews = newReviews;
fs.writeFileSync(storePath, JSON.stringify(store, null, 2), 'utf8');

// Verify summary stats
const reviewedPropIds = new Set(store.reviews.map(r => r.property_id));
console.log(`Seeded total reviews: ${store.reviews.length}`);
console.log(`Properties with Reality Score reviews: ${reviewedPropIds.size} of ${store.properties.length}`);
