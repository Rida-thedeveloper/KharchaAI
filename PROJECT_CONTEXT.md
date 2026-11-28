# KharchaAI — Master Project Context & AI Handoff Specification

> **Notice for Any AI Agent / LLM Engineer Reading This File:**  
> This file is the single source of truth for the entire **KharchaAI** project. Read this document completely before generating code, altering architecture, or modifying any configurations. Follow all rules, constraints, and verified parameters strictly.

---

## 1. Project Overview & Mission

- **Project Name:** KharchaAI
- **Event:** DevFest Pakistan 2026 Buildathon
- **Track / Theme:** "Agents of Change"
- **GitHub Repository:** [https://github.com/Rida-thedeveloper/KharchaAI](https://github.com/Rida-thedeveloper/KharchaAI)
- **Primary Purpose:** An autonomous, AI-powered household financial auditor and advisor engineered specifically for Pakistani households.
- **Core Problem Solved:** Daily household spending in Pakistan is scattered across handwritten receipts, thermal paper slips (kachay receipts), utility bills (KElectric, SSGC, SNGPL, WAPDA), Urdu voice notes, and cash transactions. KharchaAI uses multimodal Gemini AI to extract, categorize, audit, and provide real-time budget intelligence in Pakistani Rupee (PKR).

---

## 2. Strict Project Constraints & Rules

1. **Mobile-First (Android):**
   - The frontend is strictly a **React Native + Expo (TypeScript)** Android mobile application.
   - **DO NOT** convert this into a website, web dashboard, or standard HTML/JS app.
   - Designed and tested for mobile touchscreens (safe area insets, bottom tab bars, scroll views).
2. **Design System & Theme (Locked):**
   - **Palette:** Blue Fintech / Banking Aesthetic (do NOT revert to green).
     - Deep Navy Hero & Headers: `#102B5C`
     - Royal Blue Interactive / Primary: `#2457A7`
     - Background / Light Surface: `#F5F7FA`
     - Card Surface / White: `#FFFFFF`
     - Ice Blue Accents: `#DCE6F5`
     - Charcoal Body Text: `#252D3A`
     - Muted Secondary Text: `#64748B`
     - Danger / Warning: `#EF4444`
     - Success / Income: `#10B981`
3. **Google Cloud Firestore Database ID (Critical Quirk):**
   - **Database ID:** `ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363`
   - **WARNING:** The project has **NO** `(default)` database! Any call defaulting to `(default)` will throw a 404 error. Always pass `database='ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363'`.
4. **Security & Secrets:**
   - **Never** commit `.env`, `credentials.json`, or service account keys to git.
   - Ensure `backend/.env` is kept in `.gitignore`.
   - Never print raw access tokens, API keys, or private secrets in logs or terminal output.

---

## 3. Technology Stack & Infrastructure

### 3.1 Mobile Frontend (`mobile/`)
- **Framework:** React Native (Expo SDK 52/53) with TypeScript
- **Icons:** `lucide-react-native`
- **Safe Area:** `react-native-safe-area-context`
- **Navigation:** Custom Tab Bar + Stack (`@react-navigation/native` ready)
- **Formatting:** Pakistani Number Formatting (`PKR 243,320` / Urdu lakh/crore standard)

### 3.2 Backend API (`backend/`)
- **Runtime:** Python 3.12 (managed via virtualenv `backend/venv`)
- **Framework:** FastAPI with Uvicorn
- **Configuration:** `pydantic-settings` (loading `.env` and environment variables)
- **SDKs:** `google-cloud-firestore`, `google-genai`, `google-cloud-storage`

### 3.3 Google Cloud Services
- **Google Cloud Project ID:** `gen-lang-client-0154702453`
- **Google Account:** `ridathedeveloper@gmail.com`
- **Billing Account:** DevFest GDP Credit Account (`01CE19-D9E4E7-69CE19`)
- **Region / Location:** `us-central1`
- **Cloud Storage Bucket:** `kharcha-ai-assets-0154702453`
- **Gemini API:**
  - Service: `generativelanguage.googleapis.com` (Enabled with GDP Credits)
  - Active verified model: `gemini-flash-latest` (also supported: `gemini-3.5-flash-lite`, `gemini-3.8-flash`)
  - *Note on Vertex AI:* `aiplatform.googleapis.com` requires Gemini Enterprise Agent Platform licensing on this project. Use the enabled Gemini API with project API keys or ADC.

---

## 4. Directory Structure

```
KharchaAI/
├── .gitignore
├── PROJECT_CONTEXT.md           # Master AI handoff & project specification (this file)
├── README.md                    # Public GitHub documentation
│
├── mobile/                      # React Native + Expo Application
│   ├── app.json                 # Expo config (orientation, bundle ID, splash)
│   ├── package.json             # NPM dependencies & scripts
│   ├── tsconfig.json            # TypeScript configuration
│   ├── assets/                  # App icons, splash, and images
│   └── App.tsx                  # Main mobile UI entry point & tab navigation
│
└── backend/                     # FastAPI Python Backend
    ├── .env                     # Local environment secrets (DO NOT COMMIT)
    ├── .gitignore               # Backend gitignore
    ├── requirements.txt         # Python dependencies
    ├── main.py                  # FastAPI application entry point
    ├── test_repositories.py     # Safe CRUD integration test suite
    └── app/
        ├── core/
        │   └── config.py        # Pydantic Settings (PROJECT_ID, FIRESTORE_DATABASE, etc.)
        ├── services/
        │   └── db_service.py    # Singleton Firestore client with ADC + gcloud fallback
        ├── models/              # Validated Pydantic models (User, Expense, Budget, GroceryItem, Insight)
        │   ├── user.py
        │   ├── expense.py
        │   ├── budget.py
        │   ├── grocery.py
        │   ├── insight.py
        │   └── __init__.py
        ├── repositories/        # Firestore Repository Layer (Scoped by user_id)
        │   ├── user_repository.py
        │   ├── expense_repository.py
        │   ├── budget_repository.py
        │   ├── grocery_repository.py
        │   ├── insight_repository.py
        │   └── __init__.py
        ├── agents/              # Gemini Multimodal AI Agents (receipt scanner, voice processor)
        └── api/                 # FastAPI router endpoints (/expenses, /budgets, /agent)
```

---

## 5. Environment Configuration

### `backend/.env` File Content:
```env
PROJECT_ID=gen-lang-client-0154702453
LOCATION=us-central1
GCS_BUCKET_NAME=kharcha-ai-assets-0154702453
FIRESTORE_DATABASE=ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363
GEMINI_MODEL=gemini-flash-latest
PORT=8080
```

---

## 6. How to Run & Develop

### 6.1 Running the Mobile App (Expo)
```bash
cd mobile
npm install
npx expo start --lan
```
- Open **Expo Go** on an Android phone on the same Wi-Fi network and scan the terminal QR code.
- Or press `a` in the terminal to launch on a connected Android device or emulator.

### 6.2 Running the Backend API (FastAPI)
```bash
cd backend

# On Windows:
python -m venv venv
venv\Scripts\activate

# Install dependencies:
pip install -r requirements.txt

# Start API server:
uvicorn main:app --host 0.0.0.0 --port 8080 --reload
```
- Interactive Swagger API Documentation: `http://localhost:8080/docs`

### 6.3 Running Repository Integration Tests
```bash
cd backend
venv\Scripts\python.exe test_repositories.py
```
Performs safe, live end-to-end CRUD across `users`, `expenses`, `budgets`, `grocery_items`, and `insights` on Firestore database `ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363` using a temporary user and deletes all test records upon completion.

### 6.4 Google Cloud Authentication for Developers
1. Log in with the project account:
   ```bash
   gcloud auth login ridathedeveloper@gmail.com
   gcloud config set project gen-lang-client-0154702453
   ```
2. Enable Application Default Credentials (ADC):
   ```bash
   gcloud auth application-default login
   ```
   *(Note: `backend/app/services/db_service.py` has an automated fallback to the active `gcloud` CLI access token if ADC is missing during local development).*

---

## 7. Current Project Progress & Phase Roadmap

| Phase | Description | Status |
|---|---|---|
| **Phase 0** | Environment inspection, toolchain verification, and git configuration | **COMPLETED** |
| **Phase 1** | Mobile UI setup, Taste-skill design polish, Blue Fintech theme application | **COMPLETED** |
| **Phase 2** | Google Cloud Auth, Firestore verified connection, Gemini model diagnostics | **COMPLETED** |
| **Phase 3** | Firestore Schema & Repository Layer (Users, Expenses, Budgets, Grocery, Insights) | **COMPLETED & VERIFIED** |
| **Phase 4** | Multimodal Gemini AI Agents (Urdu voice note parsing & receipt image auditor) | **READY TO START** |
| **Phase 5** | FastAPI Backend Endpoints & Mobile-to-Backend HTTP Client Integration | PENDING |
| **Phase 6** | End-to-End Testing, Cloud Run Deployment, DevFest Demo Prep | PENDING |

---

## 8. Firestore Collections & Repository Usage

### 8.1 Collections
- **`users`**: `{ user_id, name, preferred_language, currency: 'PKR', household_size, created_at, updated_at }`
- **`expenses`**: `{ expense_id, user_id, title, amount (float rounded to 2 decimals), currency: 'PKR', category, merchant, payment_method, expense_date, source, items, notes, created_at, updated_at }`
- **`budgets`**: `{ budget_id: '{user_id}_{cat}_{year}_{month}', user_id, category, monthly_limit, currency: 'PKR', month, year, created_at, updated_at }`
- **`grocery_items`**: `{ item_id, user_id, name, quantity, unit, price, currency: 'PKR', purchase_date, created_at, updated_at }`
- **`insights`**: `{ insight_id, user_id, title, description, insight_type, related_category, status: 'new'|'read'|'dismissed'|'actioned', created_at }`

### 8.2 Repository Code Snippet
```python
from app.models.expense import ExpenseCreate, ExpenseCategory, PaymentMethod, ExpenseSource
from app.repositories import expense_repo

new_expense = expense_repo.create_expense(
    ExpenseCreate(
        user_id="user_123",
        title="Grocery Store Rashan",
        amount=8450.50,
        category=ExpenseCategory.GROCERIES,
        merchant="Imtiaz Super Market",
        payment_method=PaymentMethod.CARD,
        source=ExpenseSource.MANUAL,
    )
)
print("Created expense ID:", new_expense.expense_id)
```

---

## 9. Verified Gemini AI Model Invocation Snippet

When querying Gemini via Google Cloud services:

```python
import os
from google import genai

# Using API key or ADC
client = genai.Client()
response = client.models.generate_content(
    model="gemini-flash-latest",
    contents="Extract the total amount and store name from this receipt: [Receipt text/image]"
)
print(response.text)
```

---
*Created for KharchaAI — DevFest Pakistan 2026. Keep this file updated as new phases complete.*
