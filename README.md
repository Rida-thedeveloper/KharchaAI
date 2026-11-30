# KharchaAI v2.0 — AI-Powered Pakistani Household Expense Tracker

> **Urdu / Roman Urdu main boliye, AI samajhta hai.** — Voice, scan, aur AI se apna kharcha track karo.

[![Live App](https://img.shields.io/badge/Live%20App-Firebase%20Hosting-orange?logo=firebase)](https://gen-lang-client-0154702453.web.app)
[![Backend](https://img.shields.io/badge/Backend-Render-46E3B7?logo=render)](https://kharchaai-backend.onrender.com)
[![License](https://img.shields.io/badge/License-MIT-blue)](./mobile/LICENSE)

---

## ✨ What is KharchaAI?

KharchaAI is an AI-powered expense tracker built **specifically for Pakistani households**. It understands Urdu, Roman Urdu, and English voice input, reads Pakistani bills and receipts via OCR, and gives you a smart financial audit of your monthly spending — all in a beautiful lavender-purple mobile-first interface.

### Key Features

| Feature | Description |
|---------|-------------|
| 🎙️ **Voice Entry** | Say your expense in Roman Urdu, Urdu, or English — AI extracts amount, category, vendor |
| 🧾 **Receipt Scanning** | OCR scan of any Pakistani bill (grocery, fuel, utility, dining) |
| 🤖 **AI Financial Auditor** | Anomaly detection, budget analysis, monthly spending insights |
| 📊 **Category Charts** | Donut chart + 7-day bar chart of your spending |
| 🌐 **3-Language UI** | Switch between Roman Urdu / اردو / English on the fly |
| 💰 **Monthly Liquidity Cap** | Tracks remaining budget with visual progress bar |
| 📋 **Allocated Reserves** | Pre-planned category budgets |
| 🔒 **Firebase Auth** | Secure email/password accounts — your data stays yours |
| 📱 **Mobile + Web** | Works in browser AND as a React Native mobile app |

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                     USER'S DEVICE                       │
│  React Native (Expo) ─── Web (Firebase Hosting)         │
│  Mobile APK  ──────────── Android / iOS                 │
└───────────────────┬─────────────────────────────────────┘
                    │ HTTPS API calls
                    ▼
┌─────────────────────────────────────────────────────────┐
│              BACKEND  (Render.com)                       │
│  FastAPI + Python 3.11                                   │
│  Auto-deploys from GitHub main branch                    │
│  URL: https://kharchaai-backend.onrender.com            │
└──────┬──────────────┬────────────────┬───────────────────┘
       │              │                │
       ▼              ▼                ▼
 PostgreSQL     Google Gemini     Google Cloud
 (Render DB)    (AI Analysis)     Vision API
                                  (OCR Receipts)
                    │
                    ▼
             Firebase Auth
             (User accounts)
```

**Stack at a glance:**
- **Frontend:** React Native + Expo SDK 51 (web via `expo export`)
- **Hosting:** Firebase Hosting (`gen-lang-client-0154702453`)
- **Backend:** FastAPI (Python 3.11) on Render.com — free tier
- **Database:** PostgreSQL (Render-managed)
- **Auth:** Firebase Authentication (Email/Password)
- **AI:** Google Gemini API (voice parsing + financial audit)
- **OCR:** Google Cloud Vision API via Service Account JSON

---

## 📁 Project Structure

```
KharchaAI/
├── mobile/                    # React Native / Expo frontend
│   ├── src/
│   │   ├── screens/           # HomeScreen, AuthScreen, ScanScreen, etc.
│   │   ├── components/        # StatCard, DonutChart, BarChart, BottomNav, VoiceModal…
│   │   ├── theme/             # tokens.ts (colors, spacing, typography)
│   │   ├── auth/              # Firebase AuthContext
│   │   ├── api/               # Backend API client
│   │   └── utils/             # Language helpers, formatters
│   ├── App.tsx                # Root component, navigation state, language switcher
│   ├── post-export.js         # ⚠️ MUST run after expo export (injects Ionicons font)
│   ├── app.json               # Expo config
│   ├── firebase.json          # Firebase hosting config
│   └── .env                   # Environment variables (not committed)
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app entry point
│   │   ├── routers/           # expenses, voice, receipts, audit, auth
│   │   ├── models/            # SQLAlchemy DB models
│   │   ├── services/          # Gemini AI, Cloud Vision OCR, Firebase verify
│   │   └── database.py        # PostgreSQL connection
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── render.yaml                # Render deployment config
├── firebase.json              # Root Firebase config
└── README.md                  # You are here
```

---

## 🚀 Quick Start (Local Development)

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 18+ | [nodejs.org](https://nodejs.org) |
| Python | 3.11+ | [python.org](https://python.org) |
| Git | Any | [git-scm.com](https://git-scm.com) |
| Firebase CLI | Latest | `npm install -g firebase-tools` |

---

## 📱 Frontend Setup (`mobile/`)

### 1. Install dependencies

```bash
cd mobile
npm install
```

### 2. Create your `.env` file

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
# Backend URL — use localhost for local dev, or the Render URL for production
EXPO_PUBLIC_BACKEND_URL=https://kharchaai-backend.onrender.com

# Firebase Web App config — get from Firebase Console > Project Settings > Your Apps > Web App
EXPO_PUBLIC_FIREBASE_API_KEY=AIza...
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=gen-lang-client-0154702453.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=gen-lang-client-0154702453
EXPO_PUBLIC_FIREBASE_APP_ID=1:...:web:...
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=gen-lang-client-0154702453.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...

# Leave false for production / cloud Firebase
EXPO_PUBLIC_USE_FIREBASE_EMULATORS=false
```

### 3. Run locally (browser)

```bash
npx expo start --web
```

Open `http://localhost:8081` in your browser.

### 4. Run on Android/iOS (optional)

```bash
npx expo start
# Press 'a' for Android emulator, 'i' for iOS simulator, scan QR for physical device
```

---

## 🌐 Deploy Frontend to Firebase Hosting

> **Every time you change frontend code**, run all 3 steps in order:

```bash
cd mobile

# Step 1: Build for web
npx expo export --platform web

# Step 2: Inject Ionicons font (REQUIRED — icons break without this)
node post-export.js

# Step 3: Deploy to Firebase
npx firebase-tools deploy --only hosting --project gen-lang-client-0154702453
```

Live URL: **https://gen-lang-client-0154702453.web.app**

> **Why `post-export.js`?** Expo's web export doesn't bundle the Ionicons TTF font properly. This script reads the font file and embeds it as a base64 `data:font/ttf` URI directly into `dist/index.html`. Without it, navigation icons show as empty boxes on web.

---

## ⚙️ Backend Setup (`backend/`)

### 1. Install Python dependencies

```bash
cd backend
python -m venv venv
venv\Scripts\activate   # Windows
# source venv/bin/activate  # Mac/Linux

pip install -r requirements.txt
```

### 2. Create backend `.env`

```bash
cp .env.example .env
```

```env
# PostgreSQL connection string — get from Render > your DB > Connection String
DATABASE_URL=postgresql://user:password@host:5432/kharchaai

# Google Gemini API key — get from https://aistudio.google.com
GEMINI_API_KEY=AIza...

# GCP Service Account JSON for Cloud Vision OCR
# Paste the ENTIRE JSON as a single-line string (replace newlines with \n)
GCP_SA_KEY_JSON={"type":"service_account","project_id":"...","private_key":"-----BEGIN RSA PRIVATE KEY-----\n..."}

# JWT secret for internal token signing
SECRET_KEY=your-random-secret-key-here-min-32-chars

# Firebase project ID for token verification
FIREBASE_PROJECT_ID=gen-lang-client-0154702453
```

### 3. Run locally

```bash
cd backend
uvicorn app.main:app --reload --port 8000
```

API docs available at: `http://localhost:8000/docs`

> **Note:** For local dev, update `mobile/.env` to point to `http://localhost:8000` as `EXPO_PUBLIC_BACKEND_URL`.

---

## ☁️ Backend Deployment (Render)

The backend **auto-deploys from GitHub** — just push to `main`.

```
GitHub push to main → Render detects → auto builds & redeploys
```

**Manual steps (first-time setup only):**

1. Go to [render.com](https://render.com) → New → Web Service
2. Connect your GitHub repo (`Rida-thedeveloper/KharchaAI`)
3. Set **Root Directory** to `backend`
4. Set **Build Command**: `pip install -r requirements.txt`
5. Set **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port 10000`
6. Add all **Environment Variables** (see table below)
7. Click Deploy

**To update backend:** Just push code to `main` — Render handles the rest.

### Render Environment Variables

| Variable | Description | Where to get |
|----------|-------------|--------------|
| `DATABASE_URL` | PostgreSQL connection string | Render > Databases > your DB > Info |
| `GEMINI_API_KEY` | Google Gemini API key | [aistudio.google.com](https://aistudio.google.com) |
| `GCP_SA_KEY_JSON` | Google Cloud Vision service account JSON (single line) | GCP Console > IAM > Service Accounts > Keys |
| `SECRET_KEY` | Random 32+ char string for JWT signing | `python -c "import secrets; print(secrets.token_hex(32))"` |
| `FIREBASE_PROJECT_ID` | Your Firebase project ID | Firebase Console > Project Settings |

> **GCP_SA_KEY_JSON tip:** In Render's env var editor, paste the full JSON. Render automatically handles multi-line values. The key needs `Cloud Vision API` and `Cloud Storage` permissions.

---

## 🔥 Firebase Setup

### First-time setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a project (or use existing: `gen-lang-client-0154702453`)
3. Enable **Authentication** → Sign-in method → **Email/Password** → Enable
4. Enable **Hosting** (already configured)
5. Go to **Project Settings** → Your apps → Web app → Copy config values to `mobile/.env`

### Firebase CLI login

```bash
npm install -g firebase-tools
firebase login
firebase use gen-lang-client-0154702453
```

### Firebase config files

| File | Purpose |
|------|---------|
| `mobile/firebase.json` | Hosting config (points to `dist/` folder) |
| `mobile/.firebaserc` | Default project alias |
| `firebase.json` (root) | Firestore rules & indexes (not used in v2.0 — PostgreSQL is primary DB) |

---

## 🛠️ Full Deploy Workflow (Contributor Guide)

### I changed the **frontend** (mobile/):

```bash
cd mobile
npx expo export --platform web
node post-export.js
npx firebase-tools deploy --only hosting --project gen-lang-client-0154702453
cd ..
git add mobile/
git commit -m "feat: your feature description"
git push origin main
```

### I changed the **backend** (backend/):

```bash
# Just push — Render auto-deploys
git add backend/
git commit -m "feat: your backend change"
git push origin main
# Wait ~2 min for Render to redeploy
```

### I changed **both**:

```bash
cd mobile
npx expo export --platform web
node post-export.js
npx firebase-tools deploy --only hosting --project gen-lang-client-0154702453
cd ..
git add .
git commit -m "feat: full-stack update"
git push origin main
```

---

## 🌍 Language Support

KharchaAI supports 3 languages with a live switcher in the app header:

| Mode | Description |
|------|-------------|
| `Roman Urdu` | Default — Roman script Urdu labels (e.g. "Aaj ka Kharcha") |
| `اردو` | Native Urdu script (RTL text) |
| `English` | Full English labels |

Voice input works in **all three** simultaneously — the AI detects the language automatically.

**Shopping list / voice note parsing:** The AI uses Gemini to extract items from natural speech like _"Aaj sabzi mandi se aloo, pyaaz aur dhaniya laya 450 rupay ka"_ → auto-categorized as Groceries, Rs. 450.

---

## 🔌 API Endpoints Reference

Base URL: `https://kharchaai-backend.onrender.com`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/auth/verify` | Verify Firebase ID token |
| `GET` | `/expenses/` | List user's expenses |
| `POST` | `/expenses/` | Add new expense |
| `DELETE` | `/expenses/{id}` | Delete expense |
| `POST` | `/voice/parse` | Parse voice transcript → expense |
| `POST` | `/receipts/scan` | OCR scan of receipt image |
| `GET` | `/audit/summary` | AI financial audit & anomaly detection |
| `GET` | `/audit/chat` | Chat with AI auditor |
| `GET` | `/health` | Health check |

Full API docs: `https://kharchaai-backend.onrender.com/docs`

---

## 🐛 Common Issues & Fixes

| Problem | Cause | Fix |
|---------|-------|-----|
| Icons show as boxes on web | Ionicons font not embedded | Run `node post-export.js` after `expo export` |
| `&&` syntax error in PowerShell | PowerShell doesn't support `&&` | Use `;` or separate commands |
| Backend 502 / cold start delay | Render free tier sleeps after 15 min | First request takes ~30s to wake up |
| `tsc` not found | TypeScript not in PATH | Use `node .\node_modules\typescript\bin\tsc` |
| Voice modal too wide on web | CSS sizing issue | Already fixed in v2.0 — `maxWidth: 420` |
| Auth screen solid purple | Old theme token | Fixed in v2.0 — now soft lavender `#F6F6FC` bg |
| Receipt OCR fails | GCP_SA_KEY_JSON not set on Render | Paste full service account JSON in Render env vars |

---

## 🗺️ Roadmap

- [ ] Push notifications (budget alerts)
- [ ] Export to Excel / PDF
- [ ] Family/household sharing mode
- [ ] UPI / JazzCash payment integration
- [ ] Offline mode with sync

---

## 🤝 Contributing

1. Fork the repo
2. Create feature branch: `git checkout -b feat/your-feature`
3. Follow the **Full Deploy Workflow** above
4. Open a Pull Request to `main`

---

## 📄 License

MIT © Rida the Developer

---

## 📞 Contact & Links

- **Live App:** https://gen-lang-client-0154702453.web.app
- **Backend API:** https://kharchaai-backend.onrender.com
- **API Docs:** https://kharchaai-backend.onrender.com/docs
- **GitHub:** https://github.com/Rida-thedeveloper/KharchaAI
