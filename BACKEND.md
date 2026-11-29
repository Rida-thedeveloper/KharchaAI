# KharchaAI — Backend Technical Specification & Architecture

This document provides a comprehensive, authoritative technical guide to the KharchaAI backend. It reflects the exact codebase implemented on the `feature/financial-auditor-agent` branch, detailing architecture, data models, deterministic financial services, AI Agent orchestration, REST API specifications, and testing verification.

---

## 1. Project Overview

### What is KharchaAI?
**KharchaAI** is an AI-powered household financial auditor and budget intelligence system specifically engineered for Pakistani families. Developed for the DevFest Pakistan 2026 Buildathon (Agents of Change track), KharchaAI addresses the localized economic realities of Pakistan—such as volatile utility bills (fuel price adjustments, peak-hour electricity tariffs), grocery price inflation, mixed cash and digital payment methods (Easypaisa, JazzCash, Nayapay, Sadapay, Raast, Bank Transfer), and multi-lingual household interaction (English, Urdu, and Roman Urdu).

### Product Direction & Agent Role
KharchaAI is an **AI-powered financial management and auditing application**, not a conversational chatbot. Its primary user experience centers on structured dashboards, expense records, category budget limits, and proactive financial insights.

The **AI Financial Auditor Agent** serves as the backend intelligence engine:
- It autonomously inspects verified financial records.
- It calculates month-over-month trends, budget pacing alerts, and statistical anomalies using deterministic Python code.
- It translates raw financial findings into actionable, empathetic financial advice tailored to Pakistani households without mathematical hallucinations.

### Backend Responsibilities
1. **Deterministic Precision**: Store and calculate all monetary amounts using integer paisa ($1\text{ PKR} = 100\text{ Paisa}$) to eliminate floating-point representation drift.
2. **Secure User Isolation**: Enforce cryptographically verified Firebase Authentication tokens and ensure strict tenant data segregation across all database operations.
3. **Deterministic Financial Services**: Provide audited calculations for monthly summaries, budget pacing, IQR outlier detection, and utility surge alarms.
4. **AI Agent Tool Calling**: Leverage Groq's high-speed LLM inference with native function/tool calling to execute local Python calculation tools.
5. **Deduplicated Insights**: Generate persistent, non-duplicative actionable financial alerts stored in Firestore.
6. **Robust REST APIs**: Expose FastAPI endpoints for mobile client integration with full OpenAPI/Swagger documentation.

---

## 2. Backend Technology Stack

| Component | Technology | Version / Specification | Role |
| :--- | :--- | :--- | :--- |
| **Runtime** | Python | `3.12` | High-performance backend execution environment |
| **Web Framework** | FastAPI | `0.165.0` | Asynchronous REST API routing, request validation, and OpenAPI documentation |
| **ASGI Server** | Uvicorn | `0.55.0` | Production ASGI web server running with uvloop and httptools |
| **Data Validation** | Pydantic / Pydantic Settings | `v2.14.4` / `v2.16.3` | Schema definition, input validation, serialization, and environment parsing |
| **Primary Database** | Google Cloud Firestore | `google-cloud-firestore 2.34.1` | NoSQL document database for users, expenses, budgets, and insights |
| **AI Agent Provider** | Groq API | `groq 1.7.0` (`>=0.11.0`) | LLM inference powering autonomous function calling and financial auditing |
| **Active AI Model** | `openai/gpt-oss-20b` | Via Groq Chat Completions | Bounded tool calling and natural language financial synthesis |
| **Authentication** | Firebase Authentication | `google-auth 2.63.1` | Google/Firebase ID token verification (`verify_firebase_token`) |
| **HTTP Clients** | HTTPX / Requests | `httpx 0.29.0`, `requests 2.34.2` | TestClient harness and external API communication |
| **Containerization** | Docker | `python:3.12-slim` | Containerized deployment target for Google Cloud Run |

---

## 3. Backend Architecture

The backend follows a layered, domain-driven architecture with strict unidirectional dependencies:

```
[ Mobile Client / API Consumers ]
               │
               ▼ (HTTPS / Bearer Token)
┌────────────────────────────────────────────────────────┐
│                   FastAPI Application                  │
│                                                        │
│  ┌──────────────────────────────────────────────────┐  │
│  │           Authentication & Security Layer        │  │
│  │   (Firebase Token Verification / Dev Gatekeeper) │  │
│  └──────────────────────────────────────────────────┘  │
│                           │                            │
│                           ▼                            │
│  ┌──────────────────────────────────────────────────┐  │
│  │                   REST API Routers               │  │
│  │  /users  /expenses  /budgets  /insights  /agent  │  │
│  └──────────────────────┬───────────────────────────┘  │
│                         │                              │
│         ┌───────────────┴───────────────┐              │
│         ▼                               ▼              │
│  ┌─────────────────────────┐   ┌────────────────────┐  │
│  │  Deterministic Services │   │   AI Auditor Agent │  │
│  │  - AnalyticsService     │   │   (Groq LLM)       │  │
│  │  - BudgetService        │◄──┤   - Native Tools   │  │
│  │  - AnomalyService       │   │   - 5-Turn Bounded │  │
│  └──────────┬──────────────┘   └────────────────────┘  │
│             │                                          │
│             ▼                                          │
│  ┌──────────────────────────────────────────────────┐  │
│  │                 Repository Layer                 │  │
│  │    ExpenseRepo, BudgetRepo, InsightRepo, etc.    │  │
│  └──────────────────────┬───────────────────────────┘  │
│                         │                              │
└─────────────────────────┼──────────────────────────────┘
                          ▼
            [ Google Cloud Firestore ]
```

### Architectural Responsibilities
- **API Routers (`app/api/`)**: Handle HTTP serialization, enforce authentication dependencies, validate payload structures via Pydantic, and delegate execution to services.
- **Authentication & Security (`app/api/deps.py`)**: Cryptographically validates incoming Firebase ID tokens against Google's public keys and injects a verified `AuthenticatedUser` object into request scope.
- **Deterministic Services (`app/services/`)**: Encapsulate all pure business logic, calculations, and statistical thresholds. They operate purely on integer paisa or `Decimal` values and have zero external AI dependencies.
- **AI Agent Engine (`app/services/auditor_agent.py`)**: Coordinates natural language understanding with Groq. It dynamically chooses deterministic tools, executes them locally against Firestore, and synthesizes grounded answers.
- **Repositories (`app/repositories/`)**: Abstract all Firestore read/write operations behind strongly-typed Python interfaces, ensuring data access isolation by `user_id`.
- **Database Client (`app/services/db_service.py`)**: Manages the singleton Firestore client, credentials discovery, and collection binding.

---

## 4. Project Folder Structure

```
KharchaAI/
├── BACKEND.md                         # Authoritative backend specification (this file)
├── backend/
│   ├── Dockerfile                     # Cloud Run container definition (Python 3.12-slim)
│   ├── requirements.txt               # Locked production dependencies
│   ├── .env.example                   # Environment configuration template with placeholders
│   ├── .gitignore                     # Git ignore rules (protects .env and credentials)
│   ├── API_DOCUMENTATION.md           # Phase 2 REST API endpoints documentation
│   ├── SERVICES_DOCUMENTATION.md      # Phase 1 Deterministic services documentation
│   ├── test_deterministic_services.py # 21 unit tests for financial math & anomalies
│   ├── test_api.py                    # 12 integration tests for REST API & auth gating
│   ├── test_agent.py                  # 15 tests for Groq tool calling, audit, & agent endpoints
│   ├── test_receipts.py               # 12 unit tests for secure receipt upload & storage isolation
│   ├── test_receipt_extraction.py     # 14 unit tests for AI vision extraction & reconciliation
│   ├── test_repositories.py           # Unit tests for repository layer interfaces
│   ├── test_gemini_38.py              # Diagnostic script (untracked, preserved)
│   │
│   └── app/
│       ├── __init__.py
│       ├── main.py                    # FastAPI application initialization & router mounting
│       │
│       ├── api/                       # REST API Route Handlers
│       │   ├── deps.py                # Firebase authentication & dev gatekeeper dependency
│       │   ├── health.py              # GET /api/health endpoint
│       │   ├── users.py               # /api/v1/users endpoints
│       │   ├── expenses.py            # /api/v1/expenses CRUD
│       │   ├── budgets.py             # /api/v1/budgets CRUD
│       │   ├── groceries.py           # /api/v1/groceries CRUD
│       │   ├── insights.py            # /api/v1/insights listing & status updates
│       │   ├── analytics.py           # /api/v1/analytics endpoints
│       │   ├── receipts.py            # /api/v1/receipts secure upload & extraction endpoints
│       │   └── agent.py               # /api/v1/agent query & audit trigger endpoints
│       │
│       ├── core/                      # Application Configuration & Primitives
│       │   ├── config.py              # Pydantic BaseSettings, env variables, & defaults
│       │   ├── currency.py            # Zero-float paisa/PKR arithmetic & quantization
│       │   └── categories.py          # Category taxonomy & Pakistani merchant aliases
│       │
│       ├── models/                    # Pydantic Domain & Transfer Schemas
│       │   ├── user.py                # User, UserCreate, UserUpdate
│       │   ├── expense.py             # Expense, ExpenseCreate, Categories, PaymentMethods
│       │   ├── budget.py              # Budget, BudgetCreate, BudgetStatus
│       │   ├── grocery.py             # GroceryItem, GroceryItemCreate
│       │   ├── insight.py             # Insight, InsightCreate, InsightType, InsightStatus
│       │   └── receipt.py             # Receipt extraction, line item, and reconciliation schemas
│       │
│       ├── repositories/              # Firestore Data Access Layer
│       │   ├── user_repository.py     # Collection: 'users'
│       │   ├── expense_repository.py  # Collection: 'expenses'
│       │   ├── budget_repository.py   # Collection: 'budgets'
│       │   ├── grocery_repository.py  # Collection: 'grocery_items'
│       │   └── insight_repository.py  # Collection: 'insights'
│       │
│       └── services/                  # Business Logic & AI Engines
│           ├── db_service.py          # Firestore connection & credential discovery
│           ├── storage_service.py     # Pluggable receipt file storage (Local / GCS)
│           ├── receipt_extraction_service.py # Groq Vision extraction & financial validation
│           ├── analytics_service.py   # Deterministic summaries & month-over-month deltas
│           ├── budget_service.py      # Category budget pacing & exhaustion engine
│           ├── anomaly_service.py     # IQR statistical outlier & utility surge detector
│           ├── auditor_agent.py       # Groq-powered Financial Auditor Agent orchestration
│           └── auditor_tools.py       # Native Python tools callable by the AI Agent
```

---

## 5. Database Design (Firestore)

KharchaAI connects to Google Cloud Firestore using `google-cloud-firestore`.

### Configuration Details
- **Project ID**: `gen-lang-client-0154702453` (default from `backend/app/core/config.py`)
- **Database**: `ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363` (configurable via `FIRESTORE_DATABASE`)
- **Credentials Discovery**: Automatically discovered via `GOOGLE_APPLICATION_CREDENTIALS`, service account files specified in configuration, or active local `gcloud` developer credentials.

### Collections & Schemas

#### 1. `users` Collection
Stores registered household accounts and localized user preferences.
- **Document ID**: `user_id` (Firebase UID)
- **Key Fields**:
  - `user_id` (`str`): Unique identifier from Firebase Authentication.
  - `email` (`str`): User email address.
  - `display_name` (`Optional[str]`): Full name or household alias.
  - `household_size` (`int`, default: `1`): Number of family members.
  - `monthly_income_paisa` (`int`, default: `0`): Baseline income in paisa.
  - `preferred_language` (`str`, default: `"en"`): `"en"`, `"ur"`, or `"roman_urdu"`.
  - `created_at` / `updated_at` (`datetime`): UTC timestamps.

#### 2. `expenses` Collection
Stores granular financial transactions.
- **Document ID**: Auto-generated UUID (`expense_id`)
- **Key Fields**:
  - `expense_id` (`str`): Unique expense identifier.
  - `user_id` (`str`, indexed): Foreign key to user document.
  - `amount_paisa` (`int`): Exact transaction value in integer paisa.
  - `amount` (`float`): PKR representation (`amount_paisa / 100.0`) for display.
  - `category` (`str`): Standard category enum (e.g., `"Food & Groceries"`, `"Electricity"`, `"Fuel & Transport"`).
  - `merchant` (`Optional[str]`): Vendor or payee name.
  - `payment_method` (`str`): Enum (`cash`, `easypaisa`, `jazzcash`, `nayapay`, `sadapay`, `raast`, `bank_transfer`, `credit_card`, `debit_card`).
  - `expense_date` (`datetime`, indexed): Exact transaction date and time.
  - `notes` (`Optional[str]`): Optional user description.
  - `source` (`str`): `"manual"`, `"receipt_scan"`, `"voice"`, or `"sms_import"`.

#### 3. `budgets` Collection
Stores monthly expenditure boundaries per category.
- **Document ID Deterministic Format**: `{user_id}_{category}_{year}_{month}`
- **Key Fields**:
  - `budget_id` (`str`): Deterministic compound identifier.
  - `user_id` (`str`, indexed): Foreign key to user document.
  - `category` (`str`): Category being bounded.
  - `month` (`int`, `1-12`): Calendar month.
  - `year` (`int`): Calendar year (e.g., `2026`).
  - `limit_paisa` (`int`): Maximum allowed expenditure in integer paisa.
  - `limit` (`float`): PKR representation (`limit_paisa / 100.0`).
  - `created_at` / `updated_at` (`datetime`): UTC timestamps.

#### 4. `grocery_items` Collection
Tracks household grocery line items for itemized price inflation auditing.
- **Document ID**: Auto-generated UUID (`item_id`)
- **Key Fields**:
  - `item_id` (`str`): Unique line item identifier.
  - `user_id` (`str`, indexed): Foreign key to user document.
  - `name` (`str`): Item name (e.g., `"Atta 10kg"`, `"Dal Chana 1kg"`, `"Milk Pak 1L"`).
  - `quantity` (`float`): Numerical quantity.
  - `unit` (`str`): Measurement unit (`kg`, `litre`, `pack`, `dozen`, `piece`).
  - `price_paisa` (`int`): Price in paisa.
  - `purchase_date` (`datetime`): Date purchased.

#### 5. `insights` Collection
Stores AI-generated financial audit observations, overspending alerts, and pacing warnings.
- **Document ID**: Auto-generated UUID (`insight_id`)
- **Key Fields**:
  - `insight_id` (`str`): Unique insight identifier.
  - `user_id` (`str`, indexed): Target household user ID.
  - `title` (`str`): Short headline (e.g., `"Budget Exceeded: Electricity"`).
  - `description` (`str`): Detailed bilingual advice with formatted currency.
  - `insight_type` (`str`): Enum (`budget_alert`, `anomaly`, `saving_opportunity`, `warning`, `info`).
  - `related_category` (`Optional[str]`): Associated expense category.
  - `status` (`str`): Enum (`unread`, `read`, `actioned`, `dismissed`).
  - `created_at` (`datetime`, indexed): Creation timestamp.

---

## 6. Authentication and Security

### Production Mode (Firebase ID Token)
1. **Verification**: In production, every request to protected routes must contain an HTTP header:
   ```http
   Authorization: Bearer <FIREBASE_ID_TOKEN>
   ```
2. **Cryptographic Validation**: Handled by `google.oauth2.id_token.verify_firebase_token`:
   - Validates the Google cryptographic signature against current public certs.
   - Validates project audience (`aud == settings.PROJECT_ID`).
   - Validates issuer (`iss == https://securetoken.google.com/<PROJECT_ID>`).
   - Validates expiration (`exp > current_timestamp`).
3. **Data Scoping**: The verified `sub` claim is extracted as `current_user.user_id`. Every repository query scopes its Firestore `.where("user_id", "==", current_user.user_id)` constraint, preventing cross-tenant data leakage.

### Development Authentication Gatekeeper (`ALLOW_DEV_AUTH`)
For local development, unit testing, and sandbox execution:
- Development authentication is gated behind the environment variable `ALLOW_DEV_AUTH`.
- It defaults strictly to `False`.
- Only when `ALLOW_DEV_AUTH=True` can clients provide a token in the format `Bearer dev-<user_id>` (e.g., `Bearer dev-test_user`).
- If dev auth is attempted while `ALLOW_DEV_AUTH=False`, the server responds with an immediate `403 Forbidden`.
- **Payload Spoofing Prevention**: Any `user_id` provided inside a JSON request payload is forcibly overwritten with `current_user.user_id`.

---

## 7. REST API Documentation

Base path: `/api/v1`

### Service Endpoints

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | Root service health & directory | No |
| `GET` | `/api/health` | Health check returning status, version, and currency (`PKR`) | No |
| `GET` | `/docs` | Interactive Swagger UI documentation | No |
| `GET` | `/redoc` | ReDoc API documentation | No |

### User Profile Endpoints

- **`GET /api/v1/users/me`**
  - **Auth**: Required
  - **Description**: Returns authenticated user profile. Automatically provisions a default user profile in Firestore if one does not exist.
  - **Response `200`**: `User` object.
- **`PATCH /api/v1/users/me`**
  - **Auth**: Required
  - **Body**: `UserUpdate` (`display_name`, `household_size`, `monthly_income_pkr`, `preferred_language`)
  - **Response `200`**: Updated `User` object.

### Expense Management Endpoints

- **`POST /api/v1/expenses`**
  - **Auth**: Required
  - **Body**: `ExpenseCreate` (`amount`: float $> 0$, `category`: str, `merchant`: str, `payment_method`: str, `expense_date`: datetime, `notes`: str)
  - **Logic**: Automatically converts `amount` to integer `amount_paisa` (`amount * 100`).
  - **Response `201`**: Created `Expense` object with `expense_id`.
- **`GET /api/v1/expenses`**
  - **Auth**: Required
  - **Query Params**: `start_date` (datetime), `end_date` (datetime), `category` (str), `limit` (int, default: 50, max: 200)
  - **Response `200`**: `List[Expense]` sorted descending by date.
- **`GET /api/v1/expenses/{expense_id}`**
  - **Auth**: Required
  - **Response `200`**: `Expense` object (or `404 Not Found` if nonexistent or owned by another user).
- **`PATCH /api/v1/expenses/{expense_id}`**
  - **Auth**: Required
  - **Body**: `ExpenseUpdate` (partial fields)
  - **Response `200`**: Updated `Expense` object.
- **`DELETE /api/v1/expenses/{expense_id}`**
  - **Auth**: Required
  - **Response `200`**: `{"status": "success", "message": "Expense deleted successfully"}`.

### Budget Management Endpoints

- **`POST /api/v1/budgets`**
  - **Auth**: Required
  - **Body**: `BudgetCreate` (`category`: str, `month`: int 1-12, `year`: int, `limit`: float $\ge 0$)
  - **Response `201`**: Created or upserted `Budget` object.
- **`GET /api/v1/budgets`**
  - **Auth**: Required
  - **Query Params**: `month` (optional int), `year` (optional int)
  - **Response `200`**: `List[Budget]`.
- **`GET /api/v1/budgets/{budget_id}`**
  - **Auth**: Required
  - **Response `200`**: `Budget` object.
- **`PATCH /api/v1/budgets/{budget_id}`**
  - **Auth**: Required
  - **Body**: `BudgetUpdate` (`limit`: float)
  - **Response `200`**: Updated `Budget` object.
- **`DELETE /api/v1/budgets/{budget_id}`**
  - **Auth**: Required
  - **Response `200`**: `{"status": "success", "message": "Budget deleted successfully"}`.

### Grocery Item Endpoints

- **`POST /api/v1/groceries`**
  - **Auth**: Required
  - **Body**: `GroceryItemCreate` (`name`: str, `quantity`: float, `unit`: str, `price`: float $\ge 0$)
  - **Response `201`**: Created `GroceryItem`.
- **`GET /api/v1/groceries`**
  - **Auth**: Required
  - **Query Params**: `start_date` (datetime), `end_date` (datetime), `limit` (int)
  - **Response `200`**: `List[GroceryItem]`.
- **`GET /api/v1/groceries/{item_id}`**
  - **Auth**: Required
  - **Response `200`**: `GroceryItem`.
- **`PATCH /api/v1/groceries/{item_id}`**
  - **Auth**: Required
  - **Body**: `GroceryItemUpdate`.
  - **Response `200`**: Updated `GroceryItem`.
- **`DELETE /api/v1/groceries/{item_id}`**
  - **Auth**: Required
  - **Response `200`**: Success status dictionary.

### Insights Endpoints

- **`GET /api/v1/insights`**
  - **Auth**: Required
  - **Query Params**: `status` (optional `InsightStatus` filter: `unread`, `read`, `actioned`, `dismissed`), `limit` (int, default: 20)
  - **Response `200`**: `List[Insight]`.
- **`GET /api/v1/insights/{insight_id}`**
  - **Auth**: Required
  - **Response `200`**: `Insight` object.
- **`PATCH /api/v1/insights/{insight_id}/status`**
  - **Auth**: Required
  - **Query Params**: `new_status` (`InsightStatus`)
  - **Response `200`**: Updated `Insight` object.

### Deterministic Analytics Endpoints

- **`GET /api/v1/analytics/monthly-summary`**
  - **Auth**: Required
  - **Query Params**: `month` (optional int), `year` (optional int)
  - **Response `200`**: Full monthly breakdown, category distribution, top merchants, and month-over-month comparison.
- **`GET /api/v1/analytics/budget-status`**
  - **Auth**: Required
  - **Query Params**: `month` (optional int), `year` (optional int)
  - **Response `200`**: Overall budget health, overspent categories list, and pacing warnings.
- **`GET /api/v1/analytics/anomalies`**
  - **Auth**: Required
  - **Response `200`**: Statistical IQR transaction outliers and utility surge alerts.

### AI Financial Auditor Agent Endpoints

- **`POST /api/v1/agent/query`**
  - **Auth**: Required
  - **Body**: `AgentQueryRequest` (`prompt`: str, max length 1000)
  - **Description**: Natural language question answering via Groq tool calling.
  - **Response `200`**:
    ```json
    {
      "status": "success",
      "user_id": "user_123",
      "prompt": "How is my grocery budget?",
      "answer": "Your grocery spending is Rs. 14,000, which is well within your Rs. 25,000 budget.",
      "tools_used": ["get_budget_status"],
      "error": null
    }
    ```
- **`POST /api/v1/agent/audit`**
  - **Auth**: Required
  - **Body**: `AuditTriggerRequest` (`month`: optional int, `year`: optional int)
  - **Description**: Executes comprehensive deterministic audit and writes deduplicated actionable insights to Firestore.
  - **Response `200`**: Audit summary, budget health statistics, anomaly counts, and newly generated insight records.

### Receipt & Bill Intelligence Endpoints (Phase 5A & 5B)

- **`POST /api/v1/receipts/upload`**
  - **Auth**: Required (`Authorization: Bearer <token>`)
  - **Content-Type**: `multipart/form-data`
  - **Form Parameter**: `file: UploadFile`
  - **Description**: Secure, authenticated intake endpoint for receipt and utility bill files (grocery receipts, K-Electric / LESCO bills, Sui Gas bills, etc.).
  - **Security & Validation Rules**:
    - **Magic Bytes Verification**: Inspects file header binary signatures to prevent MIME-type spoofing (JPEG: `\xff\xd8\xff`, PNG: `\x89PNG\r\n\x1a\n`, WEBP: `RIFF...WEBP`, PDF: `%PDF-`). Rejects mismatch between extension and true binary content with `400 Bad Request`.
    - **Extension Whitelist**: Permits only `.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`. Rejects `.exe`, `.svg`, `.txt`, etc.
    - **Size Bounds**: Streams chunks enforcing a strict maximum size limit (10 MB default, configurable via `MAX_UPLOAD_SIZE_BYTES`). Rejects over-limit files with `413 Payload Too Large`.
    - **Zero-Byte Rejection**: Rejects empty (0-byte) files with `400 Bad Request`.
    - **Path Traversal Protection**: Strips malicious filename sequences (e.g. `../../etc/passwd.jpg`) via `os.path.basename` and stores files under UUID-prefixed paths.
    - **User Storage Isolation**: Files are stored in tenant-scoped directories (`uploads/receipts/{user_id}/`).
    - **Zero Path Disclosure**: Never reveals server absolute filesystem paths in API responses; returns an opaque logical `storage_ref`.
  - **Response `201 Created`**:
    ```json
    {
      "upload_id": "4b68e98e-49b4-4530-9a2c-f62ee9f7962f",
      "storage_ref": "test_user/4b68e98e-49b4-4530-9a2c-f62ee9f7962f_grocery_bill.jpg",
      "original_filename": "grocery_bill.jpg",
      "content_type": "image/jpeg",
      "file_size_bytes": 1048576,
      "upload_timestamp": "2026-11-29T14:15:30.123456+00:00",
      "status": "uploaded",
      "message": "Receipt file uploaded and verified successfully."
    }
    ```

- **`POST /api/v1/receipts/{upload_id}/extract`**
  - **Auth**: Required (`Authorization: Bearer <token>`)
  - **Description**: Analyzes an already uploaded receipt image using Groq Vision (`qwen/qwen3.8-27b`). Extracts merchant, date, itemized line items, currency, subtotal, tax, discount, and grand total, and executes deterministic mathematical reconciliation.
  - **Security & Scoping**:
    - Strictly scoped to the authenticated user's isolated storage directory (`get_file_by_upload_id(upload_id, current_user.user_id)`).
    - Accessing another user's `upload_id` returns `404 Not Found`.
    - PDF extraction is explicitly blocked with `400 Bad Request` ("PDF receipt extraction is not supported in this phase. Please upload a JPEG, PNG, or WEBP image.").
  - **Non-Persistence Safety**: **Extracted data is NOT written to Firestore or saved as expenses**. It returns extracted information to the client for user review.
  - **Response `200 OK`**:
    ```json
    {
      "status": "success",
      "upload_id": "4b68e98e-49b4-4530-9a2c-f62ee9f7962f",
      "storage_ref": "test_user/4b68e98e-49b4-4530-9a2c-f62ee9f7962f.jpg",
      "model_used": "qwen/qwen3.8-27b",
      "extracted_data": {
        "is_receipt": true,
        "rejection_reason": null,
        "merchant_name": "Imtiaz Super Market",
        "receipt_date": "2026-11-28",
        "currency": "PKR",
        "subtotal": 1250.0,
        "tax": 50.0,
        "discount": 0.0,
        "grand_total": 1300.0,
        "line_items": [
          {"name": "Atta 10kg", "quantity": 1.0, "unit_price": 850.0, "line_total": 850.0, "confidence": 0.95},
          {"name": "Dal Chana 1kg", "quantity": 2.0, "unit_price": 200.0, "line_total": 400.0, "confidence": 0.92}
        ],
        "payment_method": "cash",
        "notes": "Counter 4 Invoice #8831",
        "overall_confidence": 0.96,
        "warnings": []
      },
      "financial_validation": {
        "is_valid": true,
        "calculated_items_total": 1250.0,
        "expected_grand_total": 1300.0,
        "reported_grand_total": 1300.0,
        "discrepancy": 0.0,
        "warnings": []
      },
      "message": "Receipt data extracted and mathematically validated successfully."
    }
    ```

- **`POST /api/v1/receipts/{upload_id}/confirm` (Phase 5C)**
  - **Auth**: Required (`Authorization: Bearer <token>`)
  - **Description**: Accepts user-reviewed and corrected receipt fields, enforces server-side financial validations, reconciles item math and totals, and atomically persists **one consolidated `Expense` document** in Firestore with line items embedded in `items`. Simultaneously writes a transactional confirmation marker to prevent duplicate expense creation.
  - **Security & Scoping**:
    - `user_id` is derived strictly from the authenticated token (`get_current_user`).
    - Verifies file ownership via `storage_service.get_file_by_upload_id(upload_id, user_id)`. Mismatch returns `404 Not Found`.
  - **Server-Side Financial Validation**:
    - Requires at least one line item.
    - Validates positive quantities (`> 0`) and exact integer paisa conversions (`pkr_to_paisa`) with at most 2 decimal places. Rejects negative or fractional-paisa values with `422 Unprocessable Entity`.
    - Enforces line-item math: `quantity × unit_price` is computed in Decimal, rounded to nearest paisa via `ROUND_HALF_UP`, and compared exactly to submitted `line_total` in integer paisa. No tolerance — values must match exactly after rounding.
    - Reconciles sum of item line totals against submitted `subtotal` exactly in integer paisa (zero tolerance).
    - Reconciles overall formula: `subtotal + tax - discount == grand_total` exactly in integer paisa (zero tolerance).
  - **Single Consolidated Expense Architecture**:
    - Creates exactly ONE `Expense` document (`amount = grand_total`) with itemized line items in `items: List[ExpenseItem]`. Line items are NOT saved as separate expenses, eliminating any risk of double-counting.
    - Sets `source = ExpenseSource.RECEIPT` and stores the originating `upload_id`.
    - Normalizes `category` (using `normalize_category`) and `payment_method` with strict validation: unrecognized category or payment method values are rejected with `HTTP 422 Unprocessable Entity` rather than silently falling back to `Other`. Known case-insensitive aliases (e.g. "grocery", "bijli", "easypaisa", "credit card") are accepted.
    - Prevents tampering: `upload_id` is immutable and cannot be modified via ordinary `PATCH /api/v1/expenses/{id}` requests.
  - **Atomic Transaction & Duplicate Prevention**:
    - Uses Firestore transactions (`@firestore.transactional`).
    - Checks for the deterministic confirmation marker `receipt_confirmations/{user_id}_{upload_id}`.
    - If marker exists, aborts and raises `ReceiptAlreadyConfirmedError`, returning `HTTP 409 Conflict`.
    - If marker does not exist, commits the `Expense` document via `txn.set()` and the confirmation marker via `txn.create()` (server-side precondition: document must not exist) in a single atomic transaction. The `txn.create()` provides defense-in-depth: even if two concurrent transactions both read a non-existent marker, Firestore guarantees only one `create()` wins at commit time.
  - **Request Body (`ReceiptConfirmationRequest`)**:
    ```json
    {
      "merchant_name": "Demo Grocery Store",
      "receipt_date": "2026-11-29T12:00:00Z",
      "category": "Groceries",
      "payment_method": "Cash",
      "subtotal": 1030.00,
      "tax": 0.00,
      "discount": 30.00,
      "grand_total": 1000.00,
      "items": [
        {"name": "Milk 1L", "quantity": 2.0, "unit": "bottle", "unit_price": 250.00, "line_total": 500.00},
        {"name": "Bread", "quantity": 1.0, "unit": "loaf", "unit_price": 180.00, "line_total": 180.00},
        {"name": "Eggs", "quantity": 1.0, "unit": "dozen", "unit_price": 350.00, "line_total": 350.00}
      ],
      "notes": "Weekly grocery trip"
    }
    ```
  - **Response `201 Created` (`ReceiptConfirmationResponse`)**:
    ```json
    {
      "status": "success",
      "expense_id": "7f8b9c1d-1234-4567-89ab-cdef01234567",
      "upload_id": "4b68e98e-49b4-4530-9a2c-f62ee9f7962f",
      "user_id": "user_conf_a",
      "title": "Groceries - Demo Grocery Store",
      "category": "Groceries",
      "payment_method": "Cash",
      "grand_total": 1000.00,
      "items_count": 3,
      "confirmed_at": "2026-11-29T14:45:00.000000+00:00",
      "message": "Receipt confirmed and expense saved successfully."
    }
    ```

---

## 8. Deterministic Financial Services

All financial mathematics are implemented in `app/services/` using pure Python, integer paisa arithmetic, and `Decimal` quantization.

### Currency Precision (`app/core/currency.py`)
- Standard: **1 Pakistani Rupee (PKR) = 100 Paisa**.
- Functions:
  - `pkr_to_paisa(pkr_amount: Union[float, Decimal, int]) -> int`: Converts PKR to integer paisa using `ROUND_HALF_UP`.
  - `paisa_to_pkr_float(paisa_amount: int) -> float`: Produces display floating-point numbers at output boundaries.
  - `format_pkr(paisa_amount: int) -> str`: Formats currency with Pakistani numbering convention (e.g., `Rs. 1,25,000`).

### 1. Analytics Service (`AnalyticsService`)
Located in `app/services/analytics_service.py`:
- Aggregates category spending, transaction counts, and average ticket sizes.
- Identifies top 5 merchants and top spending categories.
- Computes month-over-month comparisons with exact mathematical edge-case handling:
  1. *Previous Month = 0, Current Month > 0*: `percentage_change = None`, `comparison_status = "new_spending"`.
  2. *Previous Month = 0, Current Month = 0*: `percentage_change = 0.0`, `comparison_status = "unchanged"`.
  3. *Previous Month > 0, Current Month = 0*: `percentage_change = -100.0`, `comparison_status = "decreased"`.
  4. *Both Months > 0*: Actual percentage delta calculated via `Decimal` and rounded to 2 decimal places.

### 2. Budget Monitoring Service (`BudgetService`)
Located in `app/services/budget_service.py`:
- Tracks category utilization against configured limits using exact integer Paisa arithmetic.
- Evaluates aggregate monthly status (`overall_status`):
  - **No configured budgets**: Returns `overall_status = "no_budget"` and `overall_utilization_percentage = 0.0`, preserving actual spending totals without inventing limits or falsely reporting spending as on track.
  - **Zero-limit budgets**: Returns `overall_status = "zero_limit"` if configured budgets total 0 PKR.
  - **Active positive budgets**: Computes utilization percentage using `Decimal` with `ROUND_HALF_UP` precision. Returns `"exceeded"` if spent > limit, `"near_limit"` if utilization $\ge 85\%$, `"pacing_fast"` if calendar pacing alert triggered, or `"on_track"`.
- Evaluates **calendar month pacing**:
  $$\text{Expected Pacing} = \frac{\text{Current Day of Month}}{\text{Total Days in Month}}$$
  If a category's spending utilization exceeds the expected calendar progress by $> 15\%$ before month end, a `pacing_alert` is triggered.
- Identifies overspent categories where actual expenditure exceeds 100% of the limit.

### 3. Anomaly Detection Service (`AnomalyService`)
Located in `app/services/anomaly_service.py`:
- **IQR Statistical Outliers**: Calculates the 25th percentile ($Q_1$), 75th percentile ($Q_3$), and Interquartile Range ($IQR = Q_3 - Q_1$). Any transaction exceeding $Q_3 + 1.5 \times IQR$ is flagged as an outlier. Requires a minimum of 4 transactions per category.
- **Utility Bill Surge Detection**: Special detector for volatile Pakistani utilities (`Electricity`, `Gas`, `Water`). Compares current bill against historical baseline (3-month rolling median). If current bill exceeds baseline by $> 30\%$, flags a surge alert.

### 4. Receipt Storage Service (`LocalStorageService` / `BaseStorageService`)
Located in `app/services/storage_service.py`:
- **Pluggable Architecture**: Implements an abstract `BaseStorageService` contract with standard asynchronous methods (`save_file`, `get_file`, `delete_file`, `file_exists`).
- **User Scoping & Isolation**: Stored files are quarantined under user-specific subdirectories (`uploads/receipts/{user_id}/`).
- **Collision & Path Traversal Prevention**:
  - File basenames are sanitized via `os.path.basename` to eliminate directory traversal payloads (`../../`).
  - Saved filenames are prefixed with a UUID4 identifier: `{uuid4}_{clean_filename}`.
  - Path resolution uses `os.path.commonpath` verification to guarantee stored files never escape the configured upload root.
- **Privacy & Abstraction**: Emits an opaque logical `storage_ref` (`{user_id}/{filename}`) instead of exposing absolute server filesystem paths. Designed for drop-in replacement with Google Cloud Storage (`GCSStorageService`) in cloud deployment.

### 5. Deterministic Receipt Reconciliation (`validate_financials`)
Located in `app/services/receipt_extraction_service.py`:
- **Mathematical Integrity**: Uses Python's `Decimal` module to perform precise financial cross-checks without floating-point precision drift.
- **Three-Tier Reconciliation**:
  1. *Itemized Line Math*: Verifies whether `quantity * unit_price == line_total` for each individual line item.
  2. *Line Items Sum Check*: Sums all extracted line totals and verifies against reported `subtotal`.
  3. *Grand Total Balance*: Verifies whether `subtotal + tax - discount == grand_total`.
- **Zero-Mutation Principle**: Never alters or forces AI-extracted figures to match calculated totals. If a discrepancy occurs, it flags detailed warnings in `FinancialValidationResult` and sets `is_valid = False` while preserving the raw extracted data.

### 6. Transactional Receipt Expense Saving (`create_receipt_expense_atomic`)
Located in `app/repositories/expense_repository.py`:
- **Transactional Atomic Commitment**: Wraps persistence in Google Cloud Firestore's `@firestore.transactional` isolation decorator.
- **Marker Document Guard**: Checks collection `receipt_confirmations` for key `{user_id}_{upload_id}` inside the transaction. If the marker is present, raises `ReceiptAlreadyConfirmedError` (triggering an HTTP 409 Conflict at the API layer).
- **All-or-Nothing Commit**: In one atomic transaction, commits:
  1. The consolidated `Expense` document (`amount = grand_total`, synchronized `amount_paisa`, category, payment method, merchant, line items with integer `price_paisa`, and immutable `upload_id`) via `txn.set()`.
  2. The confirmation marker document (`{user_id}_{upload_id}`) via `txn.create()` — a Firestore server-side precondition that rejects the write if the document already exists at commit time. This provides defense-in-depth beyond the application-level `marker_snapshot.exists` check.
- **Race Condition & Failure Resilience**: If two confirmation requests arrive concurrently, Firestore transactions guarantee serializability: exactly one succeeds. The `txn.create()` precondition ensures that even if two concurrent transactions both read a non-existent marker, only one `create()` can win at commit time; the other receives an `Aborted` error and is retried, at which point the marker exists and `ReceiptAlreadyConfirmedError` fires. If a database or network failure occurs during commit, neither the expense nor the marker is saved.
- **PATCH Immutability**: `update_expense()` explicitly removes `upload_id` from client payloads, guaranteeing that confirmed expense records cannot be detached or reassigned to a different receipt.

---

## 9. AI Financial Auditor Agent

Located in `app/services/auditor_agent.py`, the `FinancialAuditorAgent` coordinates high-level auditing and user Q&A.

### Single-Agent Architecture
KharchaAI uses a **single autonomous agent with native function calling** rather than a fragile multi-agent swarm. The agent is grounded by strict system prompt rules:
1. Grounded numbers: The LLM is strictly prohibited from doing math or inventing currency amounts.
2. Mandatory tool usage: When asked about user spending, budgets, or anomalies, the model must invoke the deterministic Python tools.
3. Pakistani localization: Generates responses in English, Urdu, or Roman Urdu (e.g., *"Aap ka Grocery ka budget control mein hai"*).

### Bounded Tool-Calling Loop
To prevent infinite tool loops or token depletion, the agent enforces a hard iteration limit:
```python
MAX_TOOL_ITERATIONS = 5
```
If the model issues tool requests beyond 5 sequential turns, the loop breaks and forces a final non-tool synthesis call.

### Implemented Agent Tools (`AuditorTools`)

```mermaid
flowchart LR
    Agent["Financial Auditor Agent (Groq)"]
    Agent -->|1| T1["get_monthly_expense_summary(month, year)"]
    Agent -->|2| T2["get_budget_status(month, year)"]
    Agent -->|3| T3["detect_spending_anomalies()"]
    Agent -->|4| T4["get_category_spending_trend(category, months_back)"]
```

1. **`get_monthly_expense_summary(month: int = None, year: int = None)`**:
   Returns total spending in PKR, transaction count, category breakdown, and month-over-month comparison.
2. **`get_budget_status(month: int = None, year: int = None)`**:
   Returns total budget, actual spending, remaining funds, overspent categories, and pacing alerts.
3. **`detect_spending_anomalies()`**:
   Returns statistical outliers and utility bill surges across historical transactions.
4. **`get_category_spending_trend(category: str, months_back: int = 3)`**:
   Returns historical month-by-month spending trends for a specific category.

### Insight Deduplication
In the `run_financial_audit()` workflow, before creating an insight in Firestore, the agent constructs a deterministic signature:
$$\text{Signature} = \text{InsightType} + \text{"\_"} + \text{Category} + \text{"\_"} + \text{Title}$$
If an active (non-dismissed) insight with the same signature already exists for that user, insight creation is skipped, preventing alert fatigue.

---

## 10. Groq Integration

### Provider & Model Specification
- **Provider**: Groq API
- **Active Text Auditor Model**: `openai/gpt-oss-20b` (specified via `GROQ_MODEL`)
- **Active Vision Receipt Model**: `qwen/qwen3.8-27b` (specified via `GROQ_VISION_MODEL`)
- **SDK**: `groq>=0.11.0` (official Python SDK v1.7.0 installed)
- **Protocols**:
  - Text Auditor: OpenAI-compatible Chat Completions API with native `tools` parameter.
  - Vision Extractor: Multimodal Chat Completions with base64 data URLs (`data:image/...;base64,...`) and structured JSON enforcement (`response_format={"type": "json_object"}`).

### Required Environment Variables

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `GROQ_API_KEY` | Secret API key obtained from Groq console | `gsk_...` (Never commit) |
| `GROQ_MODEL` | Target text LLM model identifier on Groq | `openai/gpt-oss-20b` |
| `GROQ_VISION_MODEL` | Target vision model for receipt/bill extraction | `qwen/qwen3.8-27b` |

*Note on Legacy Gemini Configuration: Legacy settings (`GEMINI_MODEL`, `GEMINI_API_KEY`) remain in `app/core/config.py` for backward compatibility, but Groq is the sole active AI provider powering the agent and vision extraction.*

---

## 11. Automated Testing

The backend test suite contains **103 automated unit and integration tests** across six test modules:

| Test Module | Tests | Execution Time | Coverage Scope |
| :--- | :--- | :--- | :--- |
| `test_deterministic_services.py` | 26 passed | ~0.10s | Paisa conversion, zero float drift, month-over-month deltas (all 4 cases), budget pacing, zero-limit budgets, aggregate monthly budget status (no budget zero spending, no budget positive spending, zero limit, normal on track, budget exceeded), IQR outlier math, utility surge alerts. |
| `test_api.py` | 12 passed | ~0.15s | Health check, root endpoint, 401 unauthenticated rejection, production token validation, dev auth gating, expense CRUD & user isolation, budget CRUD, grocery CRUD, analytics endpoints. |
| `test_agent.py` | 17 passed | ~0.15s | Mocked Groq SDK orchestration, tool dispatch, malformed JSON recovery, multi-tool turns, Roman Urdu queries, rate limit handling (`RateLimitError`), max iteration bounds (`MAX_TOOL_ITERATIONS=5`), audit deduplication, unconfigured budget status propagation (`no_budget`), truthful non-hallucinatory agent response to unbudgeted query, `/agent/query` and `/agent/audit` endpoints. |
| `test_receipts.py` | 12 passed | ~0.25s | Receipt & bill upload validation: magic byte checking (JPEG, PNG, WEBP, PDF), extension whitelist, MIME spoofing prevention, 0-byte rejection, 10MB limit enforcement, path traversal defense, user storage isolation, and 401 auth gating. |
| `test_receipt_extraction.py` | 14 passed | ~0.50s | AI vision receipt extraction: itemized line items, missing fields handling (merchant, date, prices), blurry/low confidence flagging, non-receipt detection, malformed JSON recovery, provider timeout/rate limits (503/429/502), cross-user access defense, PDF rejection, and deterministic math reconciliation. |
| `test_receipt_confirmation.py` | 22 passed | ~0.35s | Receipt confirmation & atomic saving (Phase 5C): successful confirmation, user-corrected fields persistence, strict auth token scoping, cross-user 404 rejection, duplicate confirmation 409 rejection (`receipt_confirmations` marker), **genuine threaded concurrency** race condition (barrier-synchronized OS threads), category/payment normalization with **strict rejection of unknown values** (HTTP 422), negative/fractional paisa 422 rejection, **exact integer-paisa line item arithmetic** (ROUND_HALF_UP, zero tolerance), subtotal vs item sum exact paisa equality, grand total reconciliation exact paisa equality, **1-paisa boundary mismatch rejection**, **fractional-quantity weighted items** (0.375 kg × 240 PKR), **ROUND_HALF_UP fractional rounding acceptance** (1.5 kg × 155.33 PKR → 233.00), **off-by-one-paisa rounded line total rejection**, atomic commit rollback simulation, PATCH immutability of `upload_id`, and **create-only marker mock double** (`txn.create()` → `AlreadyExists` on duplicate). |
| **Combined Suite** | **103 passed** | **~1.3s** | Complete backend business logic, storage isolation, vision extraction, transactional persistence, budget status correctness, and API contracts. |

> [!NOTE]
> Mocked unit tests confirm internal application wiring and error handling, but do not substitute for live production testing against live external APIs.

---

## 12. Live Integration Verification (Phase 4C & 5B)

### 1. Financial Auditor Live Test (Phase 4C)
A single controlled live integration test was executed on **November 29, 2026** to verify end-to-end functionality of Groq native function calling and Firestore read integration using `openai/gpt-oss-20b`. Succeeded across 3 turns and 2 live deterministic tool calls with zero mutations.

### 2. Vision Receipt Model Capability Verification (Phase 5B)
A controlled live capability verification was conducted on **November 29, 2026** with the configured Groq credentials:
- **Verified Vision Model**: `qwen/qwen3.8-27b` on Groq API.
- **Multimodal Support**: Successfully processed synthetic image base64 data URLs.
- **JSON Object Mode**: Confirmed native structured JSON enforcement (`response_format={"type": "json_object"}`).
- **Privacy & Cost**: Tested strictly with synthetic fictional receipts (no real user receipt or personal data uploaded), with zero leaked credentials and minimal token consumption.

### 3. Controlled Live Receipt Extraction Quality Test (Phase 5B Review)
A controlled live quality test was executed on **November 29, 2026** using a synthetic grocery receipt image containing clearly readable fictional data:
- **Synthetic Receipt Profile**:
  - Merchant: `Demo Grocery Store`
  - Date: `2026-11-29`, Currency: `PKR`
  - Items:
    - `Milk 1L` (Qty: 2, Unit Price: 250, Total: 500)
    - `Bread` (Qty: 1, Unit Price: 180, Total: 180)
    - `Eggs` (Qty: 1, Unit Price: 350, Total: 350)
  - Subtotal: `1030`, Tax: `0`, Discount: `30`, Grand Total: `1000`
  - Payment Method: `Cash`
- **Extracted Model Results (`qwen/qwen3.8-27b`)**:
  - `merchant_name`: `"Demo Grocery Store"` (Exact Match)
  - `receipt_date`: `"2026-11-29"` (Exact Match)
  - `currency`: `"PKR"` (Exact Match)
  - `subtotal`: `1030.0`, `tax`: `0.0`, `discount`: `30.0`, `grand_total`: `1000.0` (All Exact Matches)
  - `line_items`: 3 items extracted with exact matching quantities, unit rates, and totals.
  - `payment_method`: `"cash"`, `notes`: `"Thank you for shopping with us!"`
  - `overall_confidence`: `1.0`, `warnings`: `[]`
- **Deterministic Reconciliation (`validate_financials`)**:
  - `is_valid`: `true`
  - `calculated_items_total`: `1030.0`
  - `expected_grand_total`: `1000.0` (`1030 + 0 - 30`)
  - `reported_grand_total`: `1000.0`
  - `discrepancy`: `0.0`
- **Inference Performance**:
  - Single turn latency: **1.464s**
  - Token consumption: ~1,298 prompt tokens, ~165 completion tokens.
- **Important Limitations**:
  - This single synthetic receipt test confirms end-to-end model pipeline integration, JSON formatting, and reconciliation mechanics. It **does NOT** represent a generalized benchmark or statistical OCR accuracy claim for real-world degraded, wrinkled, low-contrast, or handwritten receipts.
  - Confidence scores are model-reported self-assessments bounded to `[0.0, 1.0]`, not calibrated statistical probabilities.

---

## 13. Deployment Readiness

### Docker Configuration
The backend includes a production Dockerfile (`backend/Dockerfile`):
```dockerfile
FROM python:3.12-slim
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=8080
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8080"]
```

### Deployment Status
- **Container Build Readiness**: Ready for deployment to Google Cloud Run or AWS ECS.
- **Live Deployment State**: **NOT YET DEPLOYED**. The backend is currently running and verified in local development. No public Cloud Run service has been created or deployed yet.

---

## 14. Current Implementation Status

| Milestone | Scope | Status | Verification |
| :--- | :--- | :--- | :--- |
| **Phase 1** | Deterministic Financial Services | **Complete** | 21/21 Unit tests passed; zero float drift verified. |
| **Phase 2** | REST APIs & Authentication | **Complete** | 12/12 API tests passed; token security verified. |
| **Phase 3** | AI Financial Auditor Agent | **Complete** | Native tool-calling loop and audit deduplication implemented. |
| **Phase 4A** | Gemini Live Test | **Discontinued** | Discontinued due to Gemini flash quota/availability constraints. |
| **Phase 4B** | Groq SDK Migration | **Complete** | Migrated to `groq>=0.11.0` and `openai/gpt-oss-20b`. 15/15 tests passed. |
| **Phase 4C** | Live Groq Integration Verification | **Complete** | 1 live controlled test succeeded (3 turns, 2 live tool calls, zero mutations). |
| **Phase 5A** | Secure Receipt Upload Backend | **Complete** | 12/12 Unit tests passed. Magic byte security, 10MB limit, user-scoped storage verified. |
| **Phase 5B** | AI-Powered Receipt Data Extraction | **Complete** | 14/14 Unit tests passed. Groq Vision (`qwen/qwen3.8-27b`) extraction & deterministic reconciliation verified. Zero mutations to Firestore. |
| **Phase 5C** | Expense Confirmation & Persistence | **Complete** | 22/22 Unit tests passed. Atomic Firestore transactions with `txn.create()` marker (server-side precondition), strict category/payment validation (HTTP 422 on unknowns), exact integer-paisa reconciliation (zero tolerance, ROUND_HALF_UP), genuine threaded concurrency test, consolidated expense document with item breakdown. |
| **Phase 6** | Mobile Integration | **Pending** | Connect React Native / Expo app to live backend APIs. |
| **Phase 7** | Cloud Run Production Deployment | **Pending** | Deploy Docker container and configure production domain & secrets. |

---

## 15. Known Limitations and Pending Backend Work

1. **Receipt Intelligence Pipeline (Phases 5A, 5B, 5C Complete)**:
   - Phase 5A (Secure Upload), Phase 5B (AI Vision Extraction & Mathematical Reconciliation), and Phase 5C (User Review Confirmation, Strict Category/Payment Validation, Exact Integer-Paisa Reconciliation & Atomic Firestore Persistence with `txn.create()` marker) are fully implemented and verified with 48 automated tests.
   - Receipt confirmation uses Firestore transactional isolation (`receipt_confirmations` marker via `txn.create()`) to guarantee single-expense persistence and duplicate defense. Unknown category or payment method values are rejected with HTTP 422 (no silent fallback to Other). Financial reconciliation requires exact integer-paisa equality with no tolerance.
2. **PDF Receipt OCR Processing**:
   - Receipt extraction in Phase 5B supports image formats (`image/jpeg`, `image/png`, `image/webp`). PDF extraction is intentionally gated with a clear error prompt awaiting document OCR pipeline integration.
3. **Receipt Cloud Storage Swapping**:
   - `LocalStorageService` provides complete tenant isolation on disk; swapping to Google Cloud Storage (`GCSStorageService`) will occur during cloud deployment.
4. **Urdu Voice Input Processing**:
   - `VoiceExpenseRequest` exists as a Pydantic model, but speech-to-text (STT) audio transcription is not yet integrated.
5. **Zero-Budget `overall_status` Behavior (Resolved in Phase 6.1)**:
   - When a user has configured **no budgets** for a given month, `BudgetService.get_monthly_budget_status` now explicitly returns `overall_status = "no_budget"` and `overall_utilization_percentage = 0.0` rather than misleadingly reporting `"on_track"`.
   - The Agent system instructions and tool definitions strictly prohibit claiming that unbudgeted spending is on track, and instead guide the agent to explain that no monthly budget has been configured yet and suggest setting category budgets.
6. **Mobile Client Integration**:
   - Mobile frontend repository files currently operate independently; end-to-end integration with the FastAPI backend endpoints remains to be completed.
7. **Production Deployment**:
   - Backend has not yet been deployed to Google Cloud Run.

---

## 16. Git and Version History

- **Repository**: `https://github.com/Rida-thedeveloper/KharchaAI.git`
- **Active Branch**: `feature/financial-auditor-agent`

### Key Commits on Current Branch:
- `56744ed`: Base commit.
- `20d3a6f`: `feat(backend): complete financial services and REST API foundation` (Phase 1 & Phase 2 implementation).
- `831c7b7`: `feat(agent): implement Gemini financial auditor with native function calling` (Phase 3 implementation).
- `fd8d584`: `feat(agent): migrate financial auditor from Gemini to Groq` (Phase 4B implementation, pushed to remote).

---

## 17. Environment Setup & Local Execution

### 1. Prerequisites
- Python `3.12`
- Git

### 2. Virtual Environment Setup
```bash
# Navigate to the backend directory
cd backend

# Create a virtual environment
python -m venv venv

# Activate virtual environment
# On Windows PowerShell:
.\venv\Scripts\Activate.ps1
# On Linux / macOS:
source venv/bin/activate
```

### 3. Install Dependencies
```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables
Copy `.env.example` to create your local `.env`:
```bash
cp .env.example .env
```
Populate `.env` with your actual development values:
```ini
PROJECT_ID=your_gcp_project_id
FIRESTORE_DATABASE=(default)
GROQ_MODEL=openai/gpt-oss-20b
GROQ_VISION_MODEL=qwen/qwen3.8-27b
GROQ_API_KEY=your_groq_api_key_here
ALLOW_DEV_AUTH=true
PORT=8080
UPLOAD_DIR=uploads/receipts
MAX_UPLOAD_SIZE_BYTES=10485760
```
> [!CAUTION]
> Never commit `.env` or expose secret API keys in version control.

### 5. Run the Automated Test Suite
```bash
# Run all 87 unit and integration tests
python -m unittest discover -s . -p "test_*.py" -v
```

### 6. Run the FastAPI Development Server
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8080 --reload
```
Once started, explore the interactive Swagger documentation at `http://localhost:8080/docs`.
