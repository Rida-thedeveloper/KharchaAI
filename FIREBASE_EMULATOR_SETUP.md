# KharchaAI Local Firebase Emulator Setup

This setup uses the non-cloud project ID `demo-kharchaai-local`. It starts only Firebase Authentication and Firestore emulators. No Firebase Console project, cloud credentials, production database, or billing are needed.

## Isolation behavior

- Normal runs keep the existing Firebase project and named Firestore database. Emulator mode defaults to `false`.
- The emulator launch scripts set opt-in values only in their own PowerShell processes.
- Backend emulator mode forces the demo project and Firestore `(default)` database, validates that emulator hosts are loopback addresses, and skips ADC/gcloud credential lookup.
- If emulator host variables are present without explicit backend opt-in, backend settings fail closed.
- The Auth Emulator token verifier uses the Firebase Admin SDK only in opt-in mode. Emulator-mode API requests are also restricted to loopback clients. Development `dev-*` authentication remains disabled.
- Expo connects Auth to `127.0.0.1:9099` only when the emulator web launcher enables the explicit flag. A project mismatch or unavailable emulator does not fall back to cloud Auth.
- Mobile does not use Firestore directly; authenticated app data continues to flow through FastAPI, which writes to the Firestore Emulator.
- Firestore rules deny direct client access. Backend server credentials bypass Firestore rules by design, just as with the existing server-side architecture.
- Emulator data is in memory and is cleared when the emulator process stops. No export/import or cloud database reset is used.

## Prerequisites

This machine currently has Node.js but does not have Firebase CLI or Java. Install these manually; the setup does not install global packages or alter system-wide configuration:

1. Install a Java 21 JDK and reopen PowerShell.
2. Install the Firebase CLI with `npm install -g firebase-tools`.
3. Verify with `java -version` and `firebase --version`.
4. From the repository root, install backend dependencies into the project virtual environment with `.\backend\venv\Scripts\python.exe -m pip install -r .\backend\requirements.txt`.

Firebase documents the Local Emulator Suite prerequisites and start options [here](https://firebase.google.com/docs/emulator-suite/install_and_configure). Auth and Firestore emulator clients connect using their local endpoints; see the Firebase [Auth Emulator guide](https://firebase.google.com/docs/emulator-suite/connect_auth) and [Firestore Emulator guide](https://firebase.google.com/docs/emulator-suite/connect_firestore).

## Start the three local processes

Use three PowerShell windows from the repository root:

1. Start Auth and Firestore emulators: `.\start-firebase-emulators.ps1`
2. Start the backend in forced emulator mode: `.\backend\start-emulator-backend.ps1`
3. Start Expo Web in Auth emulator mode: `.\mobile\start-emulator-web.ps1`

The browser app is available at `http://localhost:8081`, backend health at `http://127.0.0.1:8765/api/health`, and Emulator UI at `http://127.0.0.1:4000`. The backend health response should show the project ID `demo-kharchaai-local`.

Stop each process with Ctrl+C. Emulator records are discarded when the emulator process stops.

## Run isolated API integration tests

With emulators running, use another PowerShell window:

```powershell
cd backend
$env:USE_FIREBASE_EMULATORS = 'true'
$env:FIREBASE_EMULATOR_PROJECT_ID = 'demo-kharchaai-local'
$env:PROJECT_ID = 'demo-kharchaai-local'
$env:FIRESTORE_DATABASE = '(default)'
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
$env:GOOGLE_CLOUD_PROJECT = 'demo-kharchaai-local'
$env:ALLOW_DEV_AUTH = $null
.\venv\Scripts\python.exe -m unittest test_emulator_integration -v
```

The integration test creates uniquely named users only in the Auth Emulator, makes authenticated API requests, checks expense/budget CRUD and calculated summaries, verifies cross-user rejection, then deletes only the test records and emulator users it created. It never clears a database. The ordinary backend test discovery runs with emulator mode disabled and skips this live integration class.

## Troubleshooting

- Port conflicts on 8080, 9099, or 4000 stop the emulator launch script. Stop the local process occupying that port, then retry.
- If the web app reports missing Firebase configuration, verify the required client variables exist in the ignored `mobile/.env`; never paste their values into logs or reports.
- If Firebase was already initialized for the cloud project in a running JS session, fully restart Expo and reload the page before switching modes.
- Do not set emulator host variables in a normal backend process. Do not change the project ID to the demo ID for cloud use.
