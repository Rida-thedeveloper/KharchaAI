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

// Copy Ionicons to both /fonts/Ionicons.ttf and /Ionicons.ttf
if (fs.existsSync(sourceFont)) {
  fs.copyFileSync(sourceFont, path.join(fontsDir, 'Ionicons.ttf'));
  fs.copyFileSync(sourceFont, path.join(distDir, 'Ionicons.ttf'));
  console.log('Copied Ionicons.ttf to dist/fonts/ and dist/');
} else {
  console.warn('Source Ionicons.ttf not found at:', sourceFont);
}

// Copy Plus Jakarta Sans font files and read base64
const pjsWeights = [
  { folder: '400Regular', file: 'PlusJakartaSans_400Regular.ttf', weight: 400, name: 'PlusJakartaSans_400Regular' },
  { folder: '500Medium', file: 'PlusJakartaSans_500Medium.ttf', weight: 500, name: 'PlusJakartaSans_500Medium' },
  { folder: '600SemiBold', file: 'PlusJakartaSans_600SemiBold.ttf', weight: 600, name: 'PlusJakartaSans_600SemiBold' },
  { folder: '700Bold', file: 'PlusJakartaSans_700Bold.ttf', weight: 700, name: 'PlusJakartaSans_700Bold' },
  { folder: '800ExtraBold', file: 'PlusJakartaSans_800ExtraBold.ttf', weight: 800, name: 'PlusJakartaSans_800ExtraBold' },
];

const pjsBase64 = {};

for (const { folder, file } of pjsWeights) {
  const pjsSource = path.join(
    __dirname,
    'node_modules',
    '@expo-google-fonts',
    'plus-jakarta-sans',
    folder,
    file
  );
  if (fs.existsSync(pjsSource)) {
    fs.copyFileSync(pjsSource, path.join(fontsDir, file));
    fs.copyFileSync(pjsSource, path.join(distDir, file));
    pjsBase64[file] = fs.readFileSync(pjsSource).toString('base64');
    console.log(`Copied and base64-encoded ${file} for dist`);
  }
}

// Patch dist/index.html with embedded base64 fonts for instant, zero-delay rendering
const indexPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');

  let ioniconsBase64 = '';
  if (fs.existsSync(sourceFont)) {
    ioniconsBase64 = fs.readFileSync(sourceFont).toString('base64');
  }

  const pjsFaceRules = pjsWeights.map(({ file, weight, name }) => {
    const b64 = pjsBase64[file];
    const srcClause = b64
      ? `url('data:font/ttf;base64,${b64}') format('truetype'), url('/fonts/${file}') format('truetype')`
      : `url('/fonts/${file}') format('truetype')`;
    return `
      @font-face {
        font-family: '${name}';
        src: ${srcClause};
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'Plus Jakarta Sans';
        src: ${srcClause};
        font-weight: ${weight};
        font-style: normal;
        font-display: swap;
      }
    `;
  }).join('\n');

  const fontStyle = `
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
    <style id="expo-vector-icons-fonts">
      @font-face {
        font-family: 'ionicons';
        src: ${ioniconsBase64 ? `url('data:font/ttf;base64,${ioniconsBase64}') format('truetype'),` : ''}
             url('/fonts/Ionicons.ttf') format('truetype'),
             url('/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
      @font-face {
        font-family: 'Ionicons';
        src: ${ioniconsBase64 ? `url('data:font/ttf;base64,${ioniconsBase64}') format('truetype'),` : ''}
             url('/fonts/Ionicons.ttf') format('truetype'),
             url('/Ionicons.ttf') format('truetype');
        font-weight: normal;
        font-style: normal;
        font-display: block;
      }
      ${pjsFaceRules}
      * {
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
        box-sizing: border-box;
      }
      html, body {
        height: 100%;
        height: 100dvh;
        width: 100%;
        max-width: 100%;
        overflow: hidden !important;
        overscroll-behavior: none;
        margin: 0;
        padding: 0;
      }
      #root {
        display: flex;
        height: 100%;
        width: 100%;
        max-width: 100%;
        overflow: hidden;
        flex: 1;
      }
      body, #root, button, input, select, textarea {
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      }
      [style*="PlusJakartaSans_700Bold"], [style*="PlusJakartaSans_800ExtraBold"] {
        font-weight: 700 !important;
      }
    </style>
  `;

  if (html.includes('<style id="expo-vector-icons-fonts">')) {
    html = html.replace(/<style id="expo-vector-icons-fonts">[\s\S]*?<\/style>/, fontStyle.trim());
    console.log('Updated existing font definitions in dist/index.html');
  } else {
    html = html.replace('</head>', `${fontStyle}\n  </head>`);
    console.log('Injected font definitions into dist/index.html');
  }
  fs.writeFileSync(indexPath, html, 'utf8');
}
