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

// Patch dist/index.html with embedded base64 font for 100% reliability
const indexPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexPath) && fs.existsSync(sourceFont)) {
  let html = fs.readFileSync(indexPath, 'utf8');
  const fontBase64 = fs.readFileSync(sourceFont).toString('base64');

  const fontStyle = `
    <style id="expo-vector-icons-fonts">
      @font-face {
        font-family: 'ionicons';
        src: url('data:font/ttf;base64,${fontBase64}') format('truetype'),
             url('data:application/x-font-ttf;base64,${fontBase64}') format('truetype'),
             url('/fonts/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'Ionicons';
        src: url('data:font/ttf;base64,${fontBase64}') format('truetype'),
             url('data:application/x-font-ttf;base64,${fontBase64}') format('truetype'),
             url('/fonts/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
    </style>
  `;

  if (html.includes('<style id="expo-vector-icons-fonts">')) {
    html = html.replace(/<style id="expo-vector-icons-fonts">[\s\S]*?<\/style>/, fontStyle.trim());
    console.log('Updated existing @font-face with Base64 in dist/index.html');
  } else {
    html = html.replace('</head>', `${fontStyle}\n  </head>`);
    console.log('Injected Base64 @font-face into dist/index.html');
  }
  fs.writeFileSync(indexPath, html, 'utf8');
}
