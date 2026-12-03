const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
const fontsSnippet = `  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,700;0,9..144,800;1,9..144,600&family=Hind+Siliguri:wght@400;500;600;700&display=swap" rel="stylesheet" />`;

const files = fs.readdirSync(publicDir).filter(f => f.endsWith('.html'));

files.forEach(file => {
  const filePath = path.join(publicDir, file);
  let html = fs.readFileSync(filePath, 'utf8');

  if (!html.includes('fonts.googleapis.com/css2?family=Fraunces')) {
    html = html.replace('<link rel="stylesheet" href="css/style.css" />', `${fontsSnippet}\n  <link rel="stylesheet" href="css/style.css" />`);
    fs.writeFileSync(filePath, html, 'utf8');
    console.log(`Added Google Fonts to ${file}`);
  } else {
    console.log(`Already has Google Fonts: ${file}`);
  }
});
