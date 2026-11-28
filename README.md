# KharchaAI — AI-Powered Household Financial Agent for Pakistan
**DevFest Pakistan 2026 Buildathon Project**

> 📖 **Full Technical Context & AI Handoff Specification:**  
> Refer to [PROJECT_CONTEXT.md](file:///C:/Users/MMC/.gemini/antigravity/scratch/KharchaAI/PROJECT_CONTEXT.md) for complete architectural specifications, Google Cloud configuration, Firestore parameters, mobile design system, and setup instructions.

## 1. Overview
KharchaAI is an Android-first mobile financial assistant designed specifically for Pakistani households. It simplifies tracking scattered daily expenses from Urdu/Roman Urdu voice notes, grocery receipts, handwritten bills, and utility bills (electricity, gas, water) using Google Cloud Vertex AI (Gemini 1.5) and Cloud Firestore.

## 2. Technology Stack
- **Mobile Application:** React Native, Expo, TypeScript (Android-First, Expo Go & EAS Build ready)
- **Backend:** Python 3.12, FastAPI, Pydantic
- **AI Agent Engine:** Google Cloud Vertex AI (Gemini 1.5 Pro & Flash) with tool calling
- **Database:** Google Cloud Firestore (Native mode)
- **File Storage:** Google Cloud Storage
- **Deployment:** Google Cloud Run (Containerized via Docker)
- **Currency & Localization:** Pakistani Rupee (PKR), Urdu & Roman Urdu support

## 3. Project Structure
```
KharchaAI/
├── mobile/          # React Native + Expo Android Application
├── backend/         # FastAPI Backend with Vertex AI Agents
└── docs/            # Architecture diagrams & buildathon assets
```

## 4. Google Cloud Configuration
- **Project ID:** `gen-lang-client-0154702453`
- **Region:** `us-central1`
- **Gemini API:** Enabled (`generativelanguage.googleapis.com` with `gemini-flash-latest`)
- **Firestore Database ID:** `ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363` (Native mode, us-central1)

## 5. Firestore Database Schema & Repositories

### Collections & Field Descriptions
- **`users`**: User profile information
  - `user_id` (string, PK): Unique user identifier
  - `name` (string): Full or display name
  - `preferred_language` (string): Language choice (`ur`, `roman_urdu`, `en`)
  - `currency` (string): Default `PKR`
  - `household_size` (integer): Number of family members
  - `created_at`, `updated_at` (timestamps)
- **`expenses`**: Individual household transactions
  - `expense_id` (string, PK): UUID
  - `user_id` (string): Foreign key to user
  - `title` (string): Expense name / description
  - `amount` (float, strictly rounded to 2 decimal places): Monetary amount in PKR
  - `currency` (string): Default `PKR`
  - `category` (string enum): `Groceries`, `Electricity`, `Gas`, `Water`, `Fuel & Transport`, `Education`, `Healthcare`, `Home Maintenance`, `Entertainment`, `Other`
  - `merchant` (optional string): Vendor / store name
  - `payment_method` (string enum): `Cash`, `JazzCash`, `Easypaisa`, `Bank Transfer`, `Card`, `Other`
  - `expense_date` (timestamp): Date of purchase
  - `source` (string enum): `manual`, `receipt`, `voice`
  - `items` (array of objects): Line items with `name`, `quantity`, `unit`, `price`
  - `notes` (optional string)
  - `created_at`, `updated_at` (timestamps)
- **`budgets`**: Monthly category budgets
  - `budget_id` (string, PK): Deterministic `{user_id}_{category}_{year}_{month}`
  - `user_id` (string): Foreign key to user
  - `category` (string): Budget category
  - `monthly_limit` (float, 2 decimals): Budget spending ceiling in PKR
  - `currency` (string): Default `PKR`
  - `month` (integer): 1-12
  - `year` (integer): Calendar year
  - `created_at`, `updated_at` (timestamps)
- **`grocery_items`**: Granular grocery purchases and inventory items
  - `item_id` (string, PK): UUID
  - `user_id` (string): Foreign key to user
  - `name` (string): Item name (e.g. Atta, Basmati Rice, Cooking Oil)
  - `quantity` (float): Quantity count or weight
  - `unit` (string): `kg`, `g`, `litre`, `packet`, `can`, `dozen`
  - `price` (float, 2 decimals): Price in PKR
  - `currency` (string): Default `PKR`
  - `purchase_date` (timestamp)
  - `created_at`, `updated_at` (timestamps)
- **`insights`**: AI financial audits and recommendations
  - `insight_id` (string, PK): UUID
  - `user_id` (string): Foreign key to user
  - `title` (string): Short insight header
  - `description` (string): Roman Urdu or English actionable advice
  - `insight_type` (string enum): `saving_tip`, `warning`, `anomaly`, `budget_alert`, `monthly_summary`
  - `related_category` (optional string)
  - `status` (string enum): `new`, `read`, `dismissed`, `actioned`
  - `created_at` (timestamp)

### Monetary Convention
Monetary amounts are validated using Pydantic validators that guarantee positive values strictly rounded to 2 decimal places (paisa precision). In Firestore, amounts are stored as numerical values with 2-decimal precision to prevent floating-point calculation drift.

### Repository Architecture (`backend/app/repositories/`)
- `user_repository.py` (`UserRepository` / `user_repo`)
- `expense_repository.py` (`ExpenseRepository` / `expense_repo`)
- `budget_repository.py` (`BudgetRepository` / `budget_repo`)
- `grocery_repository.py` (`GroceryRepository` / `grocery_repo`)
- `insight_repository.py` (`InsightRepository` / `insight_repo`)

All repositories scope queries by `user_id` to guarantee tenant isolation.

### Authentication Limitation Note
The repository layer requires an explicit `user_id` parameter on all operations. For production and public deployment, an authentication and authorization middleware (e.g., Firebase Authentication verifying JWT tokens) must be attached to the FastAPI dependency injection pipeline to extract and enforce the authenticated user's UID.

### Running Repository Integration Tests
```bash
cd backend
venv\Scripts\python.exe test_repositories.py
```
The test suite performs safe end-to-end CRUD on all 5 collections using a temporary test user and cleans up all generated documents in a `finally` block.
