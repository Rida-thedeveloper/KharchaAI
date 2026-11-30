const fs = require('fs');
const path = require('path');

const distDir = path.join(__dirname, 'dist');
const fontsDir = path.join(distDir, 'fonts');
const sourceFont = path.join(
  __dirname,
  'node_modules',
  '@expo',
  'vector-icons',
  'build',
  'vendor',
  'react-native-vector-icons',
  'Fonts',
  'Ionicons.ttf'
);

if (!fs.existsSync(fontsDir)) {
  fs.mkdirSync(fontsDir, { recursive: true });
}

// Copy to both /fonts/Ionicons.ttf and /Ionicons.ttf
if (fs.existsSync(sourceFont)) {
  fs.copyFileSync(sourceFont, path.join(fontsDir, 'Ionicons.ttf'));
  fs.copyFileSync(sourceFont, path.join(distDir, 'Ionicons.ttf'));
  console.log('Copied Ionicons.ttf to dist/fonts/ and dist/');
} else {
  console.warn('Source Ionicons.ttf not found at:', sourceFont);
}

// Patch dist/index.html
const indexPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  const fontStyle = `
    <link rel="preload" href="/fonts/Ionicons.ttf" as="font" type="font/ttf" crossorigin="anonymous">
    <style id="expo-vector-icons-fonts">
      @font-face {
        font-family: 'ionicons';
        src: url('/fonts/Ionicons.ttf') format('truetype'),
             url('/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'Ionicons';
        src: url('/fonts/Ionicons.ttf') format('truetype'),
             url('/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
    </style>
  `;
  if (!html.includes('id="expo-vector-icons-fonts"')) {
    html = html.replace('</head>', `${fontStyle}\n  </head>`);
    fs.writeFileSync(indexPath, html, 'utf8');
    console.log('Successfully injected @font-face into dist/index.html');
  }
}
