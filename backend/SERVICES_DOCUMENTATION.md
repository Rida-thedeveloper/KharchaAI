# KharchaAI — Phase 1 Deterministic Financial Intelligence Services

This document details the deterministic financial intelligence architecture implemented in Phase 1 for KharchaAI, tailored specifically for Pakistani households.

---

## 1. Architectural Philosophy & Zero Float Drift

In financial auditing, **floating-point binary representation errors** (e.g., `0.1 + 0.2 = 0.30000000000000004`) cannot be tolerated. In Pakistan, the currency is the **Pakistani Rupee (PKR)**, and its official minor unit is the **Paisa** ($1\text{ PKR} = 100\text{ Paisa}$).

### Storage & Calculation Rules
1. **Integer Paisa Everywhere:** All monetary sums, differences, and thresholds are computed using 64-bit integer addition and subtraction (`amount_paisa`, `limit_paisa`, `price_paisa`).
2. **Deterministic Rounding:** For division operations (such as monthly averages and utilization percentages), standard Python `Decimal` quantization is applied using `ROUND_HALF_UP` to the nearest integer paisa or two decimal places.
3. **Boundary Serialization Only:** Floating-point representations (`amount_pkr`, `limit_pkr`) are produced strictly at output serialization boundaries for display by mobile clients or text generation by the Gemini AI agent.

---

## 2. Implemented Services

### A. Analytics Service (`app/services/analytics_service.py`)

Handles aggregation, category distribution, and month-over-month trend evaluation.

- **`calculate_monthly_summary(user_id, year, month, expenses=None)`**
  - **Inputs:** `user_id` (str), `year` (int), `month` (int), optional pre-fetched `expenses` list.
  - **Outputs:**
    - `total_transactions`: Total count of expense records.
    - `total_expense_paisa` / `total_expense_pkr`: Grand total spending.
    - `average_transaction_paisa` / `average_transaction_pkr`: Average transaction size.
    - `category_breakdown`: Map of category names to their respective `amount_paisa`, `amount_pkr`, `transaction_count`, and `percentage_of_total`.
    - `top_categories`: Categories ordered descending by expenditure.
    - `top_merchants`: Top 5 merchants/vendors ordered descending by expenditure.
  - **Empty Dataset:** Gracefully returns 0 totals and empty collections without division-by-zero exceptions.

- **`compare_month_over_month(user_id, current_year, current_month, current_expenses=None, previous_expenses=None)`**
  - **Inputs:** Current period and optional expense lists. Automatically calculates previous month/year across year boundaries (e.g., Jan 2026 $\rightarrow$ Dec 2025).
  - **Outputs:**
    - `difference_paisa` / `difference_pkr`: Net monetary change ($Current - Previous$).
    - `percentage_change`: Percentage delta rounded to 2 decimal places.
    - `category_comparison`: Detailed list comparing every category present in either month.

---

### B. Budget Monitoring Service (`app/services/budget_service.py`)

Tracks category-specific and overall household spending against predefined budget limits, including calendar-month pacing.

- **`evaluate_category_budget(budget, spent_paisa, year, month, as_of_date=None)`**
  - **Status Categories:**
    - `ON_TRACK`: Spending within expected limits and pacing.
    - `PACING_FAST`: Spending percentage exceeds calendar elapsed percentage by $>15\%$ before month end.
    - `NEAR_LIMIT`: Spent $\ge 85\%$ but $\le 100\%$ of budget limit.
    - `EXCEEDED`: Spent $> 100\%$ of budget limit.
    - `NO_BUDGET`: Spending exists in a category with no budget configured.
    - `ZERO_LIMIT`: Budget limit is PKR 0; any spending is an immediate overrun.
  - **Elapsed Month Pacing:** Compares $\frac{\text{Current Day}}{\text{Total Days in Month}}$ against $\frac{\text{Spent Paisa}}{\text{Limit Paisa}}$. If a household spends 80% of their grocery budget in the first 5 days, a `pacing_alert` is triggered immediately with actionable explanation text.

- **`get_monthly_budget_status(user_id, year, month, budgets=None, expenses=None, as_of_date=None)`**
  - Aggregates overall household budget health across all categories.
  - Provides counts of monitored categories, overspent categories, and pacing alerts.

---

### C. Spending Anomaly Detection Service (`app/services/anomaly_service.py`)

Identifies statistically anomalous expenses and utility surges without hallucinating baseline data.

- **`detect_transaction_anomalies(expenses, min_samples=5, iqr_multiplier=1.5)`**
  - **Method:** Interquartile Range (IQR). Upper fence = $Q_3 + (1.5 \times \text{IQR})$.
  - **Sample Guard:** Requires at least `min_samples` (default 5) in a given category. If fewer are found, flags the category under `insufficient_history_categories` rather than producing false alarms.
  - **Severity Tiers:** `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` ($> Q_3 + 3 \times \text{IQR}$).
  - **Utility Awareness:** Outliers in `Electricity`, `Gas`, and `Water` are specifically tagged as `utility_surge`.

- **`detect_category_monthly_spike(current_month_paisa, historical_monthly_paisa, category_name, threshold_percentage=40.0, min_historical_months=2)`**
  - Compares the current month's aggregate for a category against historical months.
  - Computes historical mean, standard deviation, and Z-score.
  - Flags spikes exceeding the threshold (e.g., K-Electric summer surge or sudden gas bill jump).

---

## 3. How Future REST APIs and Gemini Agent Tools Will Call These Services

### REST API Integration (Phase 2)
```python
# In app/api/analytics.py:
@router.get("/summary")
def get_summary(year: int, month: int, user: User = Depends(get_current_user)):
    return analytics_service.calculate_monthly_summary(user.user_id, year, month)

# In app/api/budgets.py:
@router.get("/status")
def get_budget_status(year: int, month: int, user: User = Depends(get_current_user)):
    return budget_service.get_monthly_budget_status(user.user_id, year, month)
```

### Gemini Agent Native Function Calling (Phase 3)
```python
# In app/agents/tools.py:
def query_household_budget_status(category: str, month: int, year: int) -> dict:
    """Invoked by Gemini when the user asks e.g. 'Mera grocery ka budget kaisa chal raha hai?'"""
    return budget_service.evaluate_category_budget(...)

def check_spending_anomalies(user_id: str) -> dict:
    """Invoked by Gemini during automated financial audit."""
    return anomaly_service.detect_transaction_anomalies(...)
```

---

## 4. How to Run Tests Locally

All tests run **100% locally** with zero external network or Gemini API dependencies:

```bash
cd backend
.\venv\Scripts\python.exe -m unittest test_deterministic_services.py -v
```
