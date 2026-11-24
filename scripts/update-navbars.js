const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');

// Map of page filenames to their active nav key
const pageActiveMap = {
  'index.html': 'home',
  'search.html': 'explore',
  'map.html': 'map',
  'messages.html': 'messages',
  'appointments.html': 'visits',
  'leases.html': 'leases',
  'calculator.html': 'calc',
  'dmp-form.html': 'dmp',
  'dmp-view.html': 'dmp',
  'pricing.html': 'pricing',
  'admin.html': 'admin',
  'login.html': 'login',
  'inventory.html': 'inventory',
  'checkout.html': 'pricing',
  'payment-success.html': 'pricing',
  'property-details.html': '',
  'property-form.html': 'inventory',
  'lease-view.html': 'leases'
};

function generateNav(activeKey) {
  return `<ul class="nav-menu" id="nav-menu">
          <li><a href="/"${activeKey === 'home' ? ' class="active"' : ''}>Home</a></li>
          <li><a href="/search"${activeKey === 'explore' ? ' class="active"' : ''}><span>🔍</span> Explore</a></li>
          <li><a href="/map"${activeKey === 'map' ? ' class="active"' : ''}><span>🗺️</span> Map View</a></li>
          <li><a href="/messages"${activeKey === 'messages' ? ' class="active"' : ''}><span>💬</span> Messages</a></li>
          <li><a href="/appointments"${activeKey === 'visits' ? ' class="active"' : ''}><span>📅</span> Visits</a></li>
          <li><a href="/leases"${activeKey === 'leases' ? ' class="active"' : ''}><span>📄</span> Leases</a></li>
          <li><a href="/calculator"${activeKey === 'calc' ? ' class="active"' : ''}><span>🧮</span> Split Calc</a></li>
          <li><a href="/dmp-form"${activeKey === 'dmp' ? ' class="active"' : ''}><span>👮</span> DMP Form</a></li>
          <li><a href="/pricing"${activeKey === 'pricing' ? ' class="active"' : ''}><span>💎</span> Pricing</a></li>
          <li><a href="/admin"${activeKey === 'admin' ? ' class="active"' : ''}><span>⚙️</span> Admin</a></li>
          <li><a href="/login"${activeKey === 'login' ? ' class="active"' : ''} id="nav-login-btn"><span>🔑</span> Login</a></li>
          <li><a href="/inventory" class="nav-inventory-btn${activeKey === 'inventory' ? ' active' : ''}"><span>📋</span> Inventory</a></li>
        </ul>`;
}

const files = fs.readdirSync(publicDir).filter(f => f.endsWith('.html'));

files.forEach(file => {
  const filePath = path.join(publicDir, file);
  let html = fs.readFileSync(filePath, 'utf8');

  const navRegex = /<ul class="nav-menu" id="nav-menu">[\s\S]*?<\/ul>/;
  if (navRegex.test(html)) {
    const activeKey = pageActiveMap[file] || '';
    const newNav = generateNav(activeKey);
    html = html.replace(navRegex, newNav);
    fs.writeFileSync(filePath, html, 'utf8');
    console.log(`Updated nav in ${file} (active: ${activeKey || 'none'})`);
  } else {
    console.log(`No nav-menu found in ${file}`);
  }
});

console.log('All navbars synchronized successfully!');
