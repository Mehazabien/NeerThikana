const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
const files = fs.readdirSync(publicDir).filter(f => f.endsWith('.html'));

files.forEach(file => {
  const filePath = path.join(publicDir, file);
  let html = fs.readFileSync(filePath, 'utf8');

  if (!html.includes('js/auth-session.js')) {
    html = html.replace('</head>', '  <script src="js/auth-session.js"></script>\n</head>');
    fs.writeFileSync(filePath, html, 'utf8');
    console.log(`Added auth-session.js to ${file}`);
  } else {
    console.log(`Already has auth-session.js: ${file}`);
  }
});
