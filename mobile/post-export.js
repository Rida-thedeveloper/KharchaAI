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

// Copy Plus Jakarta Sans font files
const pjsWeights = [
  { folder: '400Regular', file: 'PlusJakartaSans_400Regular.ttf' },
  { folder: '500Medium', file: 'PlusJakartaSans_500Medium.ttf' },
  { folder: '600SemiBold', file: 'PlusJakartaSans_600SemiBold.ttf' },
  { folder: '700Bold', file: 'PlusJakartaSans_700Bold.ttf' },
  { folder: '800ExtraBold', file: 'PlusJakartaSans_800ExtraBold.ttf' },
];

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
    console.log(`Copied ${file} to dist/fonts/ and dist/`);
  }
}

// Patch dist/index.html with embedded base64 font and Plus Jakarta Sans definitions
const indexPath = path.join(distDir, 'index.html');
if (fs.existsSync(indexPath)) {
  let html = fs.readFileSync(indexPath, 'utf8');

  let ioniconsBase64 = '';
  if (fs.existsSync(sourceFont)) {
    ioniconsBase64 = fs.readFileSync(sourceFont).toString('base64');
  }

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
      @font-face {
        font-family: 'PlusJakartaSans_400Regular';
        src: local('Plus Jakarta Sans Regular'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_400Regular.ttf') format('truetype');
        font-weight: 400;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: 'PlusJakartaSans_500Medium';
        src: local('Plus Jakarta Sans Medium'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_500Medium.ttf') format('truetype');
        font-weight: 500;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: 'PlusJakartaSans_600SemiBold';
        src: local('Plus Jakarta Sans SemiBold'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_600SemiBold.ttf') format('truetype');
        font-weight: 600;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: 'PlusJakartaSans_700Bold';
        src: local('Plus Jakarta Sans Bold'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_700Bold.ttf') format('truetype');
        font-weight: 700;
        font-style: normal;
        font-display: swap;
      }
      @font-face {
        font-family: 'PlusJakartaSans_800ExtraBold';
        src: local('Plus Jakarta Sans ExtraBold'), local('Plus Jakarta Sans'), url('/fonts/PlusJakartaSans_800ExtraBold.ttf') format('truetype');
        font-weight: 800;
        font-style: normal;
        font-display: swap;
      }
      body, #root, button, input, select, textarea {
        font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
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
