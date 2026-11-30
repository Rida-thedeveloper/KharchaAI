$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

if (-not (Test-Path -LiteralPath '.\node_modules\.bin\expo.cmd')) {
  throw 'Mobile dependencies are missing. Run npm ci inside mobile first.'
}

# Keep emulator routing local and scoped to this Expo process only.
$env:EXPO_PUBLIC_USE_FIREBASE_EMULATORS = 'true'
$env:EXPO_PUBLIC_FIREBASE_EMULATOR_PROJECT_ID = 'demo-kharchaai-local'
$env:EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR_URL = 'http://127.0.0.1:9099'
$env:EXPO_PUBLIC_BACKEND_URL = 'http://127.0.0.1:8765'

npm run web -- --port 8081
exit $LASTEXITCODE
