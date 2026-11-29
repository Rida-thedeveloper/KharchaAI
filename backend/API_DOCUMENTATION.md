# KharchaAI — Backend REST API Specification (Phase 2)

**Version:** 1.0.0  
**Base Path:** `/api/v1`  
**Currency Standard:** Pakistani Rupee (PKR), stored and aggregated internally as integer Paisa (`1 PKR = 100 Paisa`).

---

## 1. Authentication & Security Architecture

All protected endpoints require an HTTP `Authorization` header containing a Bearer token:
```http
Authorization: Bearer <TOKEN>
```

### Authentication Modes
1. **Production Mode (Firebase Authentication):**
   - Verified via Google's `google.oauth2.id_token.verify_firebase_token`.
   - The user ID is cryptographically extracted from the `sub` claim.
   - Rejects unverified, expired, or malformed tokens with `401 Unauthorized`.

2. **Development / Local Test Mode (`ALLOW_DEV_AUTH=True`):**
   - Tokens prefixed with `dev-` (e.g., `Authorization: Bearer dev-user_123`) authenticate the request as user `user_123`.
   - **Zero-Spoofing Guarantee:** The authenticated `current_user.user_id` strictly overrides any client-supplied `user_id` in request payloads.
   - When `ALLOW_DEV_AUTH=False` (default in production), development tokens are rejected with `401 Unauthorized`.

---

## 2. API Endpoints Overview

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/` | Service root and API directory | No |
| `GET` | `/api/health` | Service health status | No |
| `GET` | `/docs` | Interactive OpenAPI documentation (Swagger) | No |
| `GET` | `/api/v1/users/me` | Fetch / auto-provision authenticated user profile | Yes |
| `PATCH` | `/api/v1/users/me` | Update user profile preferences | Yes |
| `POST` | `/api/v1/expenses` | Record a new expense with integer paisa sync | Yes |
| `GET` | `/api/v1/expenses` | List paginated expenses with date & category filters | Yes |
| `GET` | `/api/v1/expenses/{expense_id}` | Retrieve single expense by ID (owner isolated) | Yes |
| `PATCH` | `/api/v1/expenses/{expense_id}` | Update existing expense | Yes |
| `DELETE`| `/api/v1/expenses/{expense_id}` | Delete expense | Yes |
| `POST` | `/api/v1/budgets` | Set or update category budget for month/year | Yes |
| `GET` | `/api/v1/budgets` | List budgets with optional month/year filter | Yes |
| `GET` | `/api/v1/budgets/{budget_id}` | Retrieve single budget by ID | Yes |
| `PATCH` | `/api/v1/budgets/{budget_id}` | Update budget monthly limit | Yes |
| `DELETE`| `/api/v1/budgets/{budget_id}` | Delete budget | Yes |
| `POST` | `/api/v1/groceries` | Add grocery item to tracking list | Yes |
| `GET` | `/api/v1/groceries` | List user grocery items with date filtering | Yes |
| `GET` | `/api/v1/groceries/{item_id}` | Retrieve grocery item by ID | Yes |
| `PATCH` | `/api/v1/groceries/{item_id}` | Update grocery item details or price | Yes |
| `DELETE`| `/api/v1/groceries/{item_id}` | Remove grocery item | Yes |
| `GET` | `/api/v1/insights` | List AI financial insights & alerts | Yes |
| `GET` | `/api/v1/insights/{insight_id}` | Retrieve specific insight | Yes |
| `PATCH` | `/api/v1/insights/{insight_id}/status` | Update insight status (`read`, `actioned`, `dismissed`) | Yes |
| `GET` | `/api/v1/analytics/monthly-summary` | Deterministic month-over-month spending report | Yes |
| `GET` | `/api/v1/analytics/budget-status` | Real-time budget utilization & pacing engine | Yes |
| `GET` | `/api/v1/analytics/anomalies` | Statistical outlier (IQR) & utility surge audit | Yes |

---

## 3. Detailed Endpoint Specifications

### 3.1 Users

#### `GET /api/v1/users/me`
Retrieves current profile. Automatically initializes a default profile if the user signs in for the first time.
- **Response `200 OK`**:
```json
{
  "user_id": "usr_991823",
  "name": "Fatima Zahra",
  "preferred_language": "ur",
  "currency": "PKR",
  "household_size": 4,
  "created_at": "2026-11-29T10:00:00Z",
  "updated_at": "2026-11-29T10:00:00Z"
}
```

#### `PATCH /api/v1/users/me`
- **Request Body**:
```json
{
  "name": "Fatima Ahmed",
  "household_size": 5,
  "preferred_language": "en"
}
```

---

### 3.2 Expenses

#### `POST /api/v1/expenses`
Records a transaction. Automatically calculates `amount_paisa = round(amount * 100)` to eliminate float precision loss. Normalizes category names (e.g. `'bijli'` $\to$ `'Electricity'`, `'groceries'` $\to$ `'Groceries'`).
- **Request Body**:
```json
{
  "title": "Atta, Ghee & Daal",
  "amount": 4250.50,
  "category": "groceries",
  "merchant": "Imtiaz Super Market",
  "payment_method": "Cash",
  "notes": "Weekly ration"
}
```
- **Response `201 Created`**:
```json
{
  "expense_id": "exp_abc123",
  "user_id": "usr_991823",
  "title": "Atta, Ghee & Daal",
  "amount": 4250.50,
  "amount_paisa": 425050,
  "currency": "PKR",
  "category": "Groceries",
  "merchant": "Imtiaz Super Market",
  "payment_method": "Cash",
  "source": "manual",
  "notes": "Weekly ration",
  "created_at": "2026-11-29T12:00:00Z"
}
```

#### `GET /api/v1/expenses`
- **Query Parameters**:
  - `start_date` (ISO format, optional)
  - `end_date` (ISO format, optional)
  - `category` (string, case-insensitive, optional)
  - `limit` (integer 1-200, default 50)

---

### 3.3 Budgets

#### `POST /api/v1/budgets`
Sets or updates a monthly budget for a specific category.
- **Request Body**:
```json
{
  "category": "electricity",
  "monthly_limit": 25000.00,
  "month": 11,
  "year": 2026
}
```
- **Response `201 Created`**:
```json
{
  "budget_id": "usr_991823_Electricity_2026_11",
  "user_id": "usr_991823",
  "category": "Electricity",
  "monthly_limit": 25000.0,
  "monthly_limit_paisa": 2500000,
  "currency": "PKR",
  "month": 11,
  "year": 2026
}
```

---

### 3.4 Groceries

#### `POST /api/v1/groceries`
- **Request Body**:
```json
{
  "name": "Super Kernel Basmati Rice",
  "quantity": 5.0,
  "unit": "kg",
  "price": 1850.00
}
```
- **Response `201 Created`**:
```json
{
  "item_id": "groc_xyz789",
  "user_id": "usr_991823",
  "name": "Super Kernel Basmati Rice",
  "quantity": 5.0,
  "unit": "kg",
  "price": 1850.00,
  "price_paisa": 185000,
  "purchase_date": "2026-11-29T12:00:00Z"
}
```

---

### 3.5 Analytics & Intelligence (Phase 1 Engine Integration)

#### `GET /api/v1/analytics/monthly-summary?month=11&year=2026`
Calculates exact spending totals in integer paisa, builds category breakdowns, and performs high-precision Decimal month-over-month comparisons handling all four mathematical boundary cases.
- **Response `200 OK`**:
```json
{
  "year": 2026,
  "month": 11,
  "total_expense_paisa": 6850000,
  "total_expense_pkr": 68500.0,
  "category_breakdown": {
    "Groceries": {
      "amount_paisa": 3200000,
      "amount_pkr": 32000.0,
      "percentage_of_total": 46.72
    },
    "Electricity": {
      "amount_paisa": 1500000,
      "amount_pkr": 15000.0,
      "percentage_of_total": 21.90
    }
  },
  "month_over_month_comparison": {
    "previous_month_paisa": 6000000,
    "change_paisa": 850000,
    "percentage_change": 14.17,
    "comparison_status": "increased"
  }
}
```

#### `GET /api/v1/analytics/budget-status?month=11&year=2026`
Computes utilization rates, remaining balances, and calendar pacing to identify if spending is on track or pacing for early exhaustion.
- **Response `200 OK`**:
```json
{
  "year": 2026,
  "month": 11,
  "overall_status": "safe",
  "total_budget_paisa": 10000000,
  "total_spent_paisa": 4500000,
  "category_details": {
    "Groceries": {
      "budget_limit_paisa": 4000000,
      "spent_paisa": 3200000,
      "percentage_used": 80.0,
      "pacing_alert": "high_pacing",
      "pacing_message": "Spent 80% with 40% of the month remaining."
    }
  }
}
```

#### `GET /api/v1/analytics/anomalies`
Runs statistical Interquartile Range (IQR) checks with an effective IQR floor and evaluates 3-month historical utility bill spikes (>25%).
- **Response `200 OK`**:
```json
{
  "anomalies_detected": [
    {
      "expense_id": "exp_bijli_001",
      "category": "Electricity",
      "amount_pkr": 38000.0,
      "anomaly_type": "utility_surge",
      "severity": "high",
      "description": "Electricity bill is 48% higher than the 3-month average."
    }
  ],
  "insufficient_history_categories": []
}
```

---

## 4. Running Backend Tests Locally

```powershell
# Navigate to backend directory
cd C:\Users\MMC\.gemini\antigravity\scratch\KharchaAI\backend

# Run Phase 1 Deterministic Services Test Suite (21 tests)
.\venv\Scripts\python.exe -m unittest test_deterministic_services.py -v

# Run Phase 2 End-to-End REST API Test Suite (11 tests)
.\venv\Scripts\python.exe -m unittest test_api.py -v
```
