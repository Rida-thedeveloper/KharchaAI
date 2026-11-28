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
- **Database:** Google Cloud Firestore (Native mode, DB `ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363`)
- **File Storage:** Google Cloud Storage
- **Deployment:** Google Cloud Run (Containerized via Docker)
- **Currency & Localization:** Pakistani Rupee (PKR), integer Paisa precision, Urdu & Roman Urdu support

## 3. Project Structure
```
KharchaAI/
├── mobile/          # React Native + Expo Android Application
├── backend/         # FastAPI Backend with Vertex AI Agents & Repositories
└── docs/            # Architecture diagrams & buildathon assets
```

## 4. Google Cloud Configuration
- **Project ID:** `gen-lang-client-0154702453`
- **Region:** `us-central1`
- **Gemini API:** Enabled (`generativelanguage.googleapis.com` with `gemini-flash-latest`)
- **Firestore Database ID:** `ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363` (Native mode, us-central1)

## 5. Financial Precision & Integer Paisa Storage

To prevent floating-point calculation drift and rounding corruption in household financial audits:
- **1 PKR = 100 Paisa (Integer Minor Unit)**.
- Firestore strictly stores monetary amounts as 64-bit integers:
  - `amount_paisa` (in `expenses`)
  - `price_paisa` (in `expenses.items` and `grocery_items`)
  - `monthly_limit_paisa` (in `budgets`)
- **Precision Validation (`app.core.currency`):**
  - Uses Python `decimal.Decimal` with `ROUND_HALF_UP`.
  - Rejects fractional paisa (e.g., `10.555` or `10.001`) with explicit `ValueError`.
  - Rejects negative amounts and zero values where invalid.
  - Zero float arithmetic used for internal accounting and balances.
  - API boundary presents both PKR decimal values and integer Paisa for transparent serialization.

## 6. Firestore Database Schema & Repositories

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
  - `amount` (float): PKR value for UI display
  - `amount_paisa` (integer): Integer minor units stored in Firestore
  - `currency` (string): Default `PKR`
  - `category` (string enum): `Groceries`, `Electricity`, `Gas`, `Water`, `Fuel & Transport`, `Education`, `Healthcare`, `Home Maintenance`, `Entertainment`, `Other`
  - `merchant` (optional string): Vendor / store name
  - `payment_method` (string enum): `Cash`, `JazzCash`, `Easypaisa`, `Bank Transfer`, `Card`, `Other`
  - `expense_date` (timestamp): Date of purchase
  - `source` (string enum): `manual`, `receipt`, `voice`
  - `items` (array of objects): Line items with `name`, `quantity`, `unit`, `price`, `price_paisa`
  - `notes` (optional string)
  - `created_at`, `updated_at` (timestamps)
- **`budgets`**: Monthly category budgets
  - `budget_id` (string, PK): Deterministic `{user_id}_{category}_{year}_{month}`
  - `user_id` (string): Foreign key to user
  - `category` (string): Budget category
  - `monthly_limit` (float): Monthly limit in PKR
  - `monthly_limit_paisa` (integer): Integer minor units in Firestore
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
  - `price` (float): Price in PKR
  - `price_paisa` (integer): Integer minor units in Firestore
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

### Repository Architecture & Security
- `user_repository.py` (`UserRepository` / `user_repo`)
- `expense_repository.py` (`ExpenseRepository` / `expense_repo`)
- `budget_repository.py` (`BudgetRepository` / `budget_repo`)
- `grocery_repository.py` (`GroceryRepository` / `grocery_repo`)
- `insight_repository.py` (`InsightRepository` / `insight_repo`)

**Multi-Tenant Isolation Guarantees:**
- All document reads are scoped by `user_id`.
- Updates and deletes strictly verify document ownership (`doc.user_id == user_id`) and immediately reject unauthorized cross-user modifications.

## 7. Running Tests
```bash
cd backend
venv\Scripts\python.exe test_repositories.py
```
Validates mathematical conversions, precision rules, multi-user isolation, and integer Firestore document persistence with 100% automated cleanup.
