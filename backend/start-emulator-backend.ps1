$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

if (-not (Test-Path -LiteralPath '.\venv\Scripts\python.exe')) {
  throw 'Backend virtual environment is missing. Create backend\venv and install requirements.txt first.'
}

# These process-scoped settings force the API and Firestore SDK onto local emulators.
$env:USE_FIREBASE_EMULATORS = 'true'
$env:FIREBASE_EMULATOR_PROJECT_ID = 'demo-kharchaai-local'
$env:PROJECT_ID = 'demo-kharchaai-local'
$env:FIRESTORE_DATABASE = '(default)'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
$env:GOOGLE_CLOUD_PROJECT = 'demo-kharchaai-local'
$env:ALLOW_DEV_AUTH = $null

& '.\venv\Scripts\python.exe' -m uvicorn app.main:app --host 127.0.0.1 --port 8765
exit $LASTEXITCODE
