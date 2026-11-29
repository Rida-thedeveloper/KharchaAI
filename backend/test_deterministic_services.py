"""Comprehensive Unit Test Suite for KharchaAI Phase 1 Deterministic Financial Engine.

Covers:
1. Exact integer paisa precision & currency conversions (100.00 -> 10000, 1250.50 -> 125050, 14850.75 -> 1485075).
2. AnalyticsService:
   - Multiple expenses in same month & categories.
   - Correct totals and averages in paisa and PKR.
   - Top categories and merchants.
   - Empty dataset handling.
   - Month-over-month comparison with positive & negative delta.
3. BudgetService:
   - Normal budget utilization (<85%).
   - Near-limit budget warning (>=85% and <=100%).
   - Exact 100% budget utilization.
   - Overspending detection (>100%).
   - Missing budget (unbudgeted category).
   - Zero-limit budget.
   - Calendar month elapsed-day pacing alert.
4. AnomalyService:
   - Normal spending pattern (no outliers).
   - Detection of unusually high individual expense via IQR fence.
   - Utility bill surge detection against historical monthly averages.
   - Insufficient historical sample handling.
   - Empty dataset handling.
   - Severity classification (Low, Medium, High, Critical).

Zero live Gemini calls. Zero paid cloud resources. Uses in-memory mock Expense and Budget objects.
"""

import sys
import unittest
from datetime import datetime, timezone
from decimal import Decimal

# Ensure backend root is in python path
sys.path.insert(0, ".")

from app.core.currency import pkr_to_paisa, paisa_to_pkr, paisa_to_pkr_float
from app.models.expense import Expense, ExpenseCategory, PaymentMethod, ExpenseSource
from app.models.budget import Budget
from app.services.analytics_service import AnalyticsService
from app.services.budget_service import BudgetService, BudgetStatus
from app.services.anomaly_service import AnomalyService, AnomalySeverity, AnomalyType


class TestCurrencyPrecision(unittest.TestCase):
    """Test integer paisa precision guarantees."""

    def test_core_conversions(self):
        self.assertEqual(pkr_to_paisa(100.00), 10000)
        self.assertEqual(pkr_to_paisa(1250.50), 125050)
        self.assertEqual(pkr_to_paisa(14850.75), 1485075)

    def test_reverse_conversions(self):
        self.assertEqual(paisa_to_pkr(10000), Decimal("100.00"))
        self.assertEqual(paisa_to_pkr(125050), Decimal("1250.50"))
        self.assertEqual(paisa_to_pkr(1485075), Decimal("14850.75"))
        self.assertEqual(paisa_to_pkr_float(1485075), 14850.75)

    def test_zero_drift_addition(self):
        """Verify that adding multiple transactions in paisa eliminates float error."""
        # 1250.50 + 14850.75 + 100.00 = 16201.25
        p1 = pkr_to_paisa(1250.50)
        p2 = pkr_to_paisa(14850.75)
        p3 = pkr_to_paisa(100.00)
        total_paisa = p1 + p2 + p3
        self.assertEqual(total_paisa, 1620125)
        self.assertEqual(paisa_to_pkr_float(total_paisa), 16201.25)


class TestAnalyticsService(unittest.TestCase):
    """Test AnalyticsService calculations and month-over-month comparisons."""

    def setUp(self):
        self.service = AnalyticsService()
        self.user_id = "test_user_analytics"

    def _make_expense(self, eid: str, title: str, amount_pkr: float, category: ExpenseCategory, merchant: str = "Test Store", dt: datetime = None) -> Expense:
        paisa = pkr_to_paisa(amount_pkr)
        return Expense(
            expense_id=eid,
            user_id=self.user_id,
            title=title,
            amount=amount_pkr,
            amount_paisa=paisa,
            category=category,
            merchant=merchant,
            expense_date=dt or datetime(2026, 11, 15, 12, 0, 0, tzinfo=timezone.utc),
        )

    def test_empty_dataset(self):
        summary = self.service.calculate_monthly_summary(
            user_id=self.user_id, year=2026, month=11, expenses=[]
        )
        self.assertEqual(summary["total_transactions"], 0)
        self.assertEqual(summary["total_expense_paisa"], 0)
        self.assertEqual(summary["total_expense_pkr"], 0.0)
        self.assertEqual(summary["average_transaction_pkr"], 0.0)
        self.assertEqual(summary["category_breakdown"], {})
        self.assertEqual(summary["top_categories"], [])
        self.assertEqual(summary["top_merchants"], [])

    def test_multiple_expenses_monthly_summary(self):
        expenses = [
            self._make_expense("e1", "Atta & Daal", 5000.00, ExpenseCategory.GROCERIES, merchant="Imtiaz Super Market"),
            self._make_expense("e2", "Cooking Oil", 2500.50, ExpenseCategory.GROCERIES, merchant="Imtiaz Super Market"),
            self._make_expense("e3", "K-Electric Bill", 12500.25, ExpenseCategory.ELECTRICITY, merchant="KElectric"),
            self._make_expense("e4", "Petrol Fuel", 4000.00, ExpenseCategory.TRANSPORT, merchant="PSO"),
        ]
        # Total paisa: 500000 + 250050 + 1250025 + 400000 = 2400075 -> PKR 24,000.75
        summary = self.service.calculate_monthly_summary(
            user_id=self.user_id, year=2026, month=11, expenses=expenses
        )
        self.assertEqual(summary["total_transactions"], 4)
        self.assertEqual(summary["total_expense_paisa"], 2400075)
        self.assertEqual(summary["total_expense_pkr"], 24000.75)

        # Average: 2400075 / 4 = 600018.75 -> rounded to 600019 paisa -> PKR 6000.19
        self.assertEqual(summary["average_transaction_paisa"], 600019)
        self.assertEqual(summary["average_transaction_pkr"], 6000.19)

        # Groceries: 500000 + 250050 = 750050 -> PKR 7500.50
        groc = summary["category_breakdown"][ExpenseCategory.GROCERIES.value]
        self.assertEqual(groc["amount_paisa"], 750050)
        self.assertEqual(groc["amount_pkr"], 7500.50)
        self.assertEqual(groc["transaction_count"], 2)

        # Top Category check
        top_cat = summary["top_categories"][0]
        self.assertEqual(top_cat["category"], ExpenseCategory.ELECTRICITY.value)
        self.assertEqual(top_cat["amount_pkr"], 12500.25)

        # Top Merchant check: Imtiaz total = 7500.50
        top_merch = summary["top_merchants"][0]
        self.assertEqual(top_merch["merchant"], "KElectric")
        second_merch = summary["top_merchants"][1]
        self.assertEqual(second_merch["merchant"], "Imtiaz Super Market")
        self.assertEqual(second_merch["amount_pkr"], 7500.50)

    def test_month_over_month_both_positive(self):
        """Case 4: Both months > 0: actual percentage change calculated via Decimal."""
        curr_expenses = [
            self._make_expense("c1", "Current Groceries", 15000.00, ExpenseCategory.GROCERIES),
            self._make_expense("c2", "Current Electricity", 10000.00, ExpenseCategory.ELECTRICITY),
        ]  # Total = 25000.00
        prev_expenses = [
            self._make_expense("p1", "Previous Groceries", 12000.00, ExpenseCategory.GROCERIES),
            self._make_expense("p2", "Previous Electricity", 8000.00, ExpenseCategory.ELECTRICITY),
        ]  # Total = 20000.00

        # Diff = +5000.00 (+25.00%)
        comparison = self.service.compare_month_over_month(
            user_id=self.user_id,
            current_year=2026,
            current_month=11,
            current_expenses=curr_expenses,
            previous_expenses=prev_expenses,
        )
        self.assertEqual(comparison["current_total_paisa"], 2500000)
        self.assertEqual(comparison["previous_total_paisa"], 2000000)
        self.assertEqual(comparison["difference_paisa"], 500000)
        self.assertEqual(comparison["difference_pkr"], 5000.00)
        self.assertEqual(comparison["percentage_change"], 25.0)
        self.assertEqual(comparison["comparison_status"], "increased")

    def test_month_over_month_prev_zero_curr_positive(self):
        """Case 1: Previous = 0, Current > 0: percentage_change is None, comparison_status is new_spending."""
        curr_expenses = [
            self._make_expense("c1", "Current Groceries", 10000.00, ExpenseCategory.GROCERIES),
        ]
        prev_expenses = []

        comparison = self.service.compare_month_over_month(
            user_id=self.user_id,
            current_year=2026,
            current_month=11,
            current_expenses=curr_expenses,
            previous_expenses=prev_expenses,
        )
        self.assertEqual(comparison["current_total_paisa"], 1000000)
        self.assertEqual(comparison["previous_total_paisa"], 0)
        self.assertEqual(comparison["difference_paisa"], 1000000)
        self.assertEqual(comparison["difference_pkr"], 10000.00)
        self.assertIsNone(comparison["percentage_change"])
        self.assertEqual(comparison["comparison_status"], "new_spending")

        # Verify category comparison also has None & new_spending
        cat_comp = comparison["category_comparison"][0]
        self.assertIsNone(cat_comp["percentage_change"])
        self.assertEqual(cat_comp["comparison_status"], "new_spending")

    def test_month_over_month_both_zero(self):
        """Case 2: Previous = 0, Current = 0: percentage_change = 0, comparison_status is unchanged."""
        comparison = self.service.compare_month_over_month(
            user_id=self.user_id,
            current_year=2026,
            current_month=11,
            current_expenses=[],
            previous_expenses=[],
        )
        self.assertEqual(comparison["current_total_paisa"], 0)
        self.assertEqual(comparison["previous_total_paisa"], 0)
        self.assertEqual(comparison["difference_paisa"], 0)
        self.assertEqual(comparison["difference_pkr"], 0.0)
        self.assertEqual(comparison["percentage_change"], 0.0)
        self.assertEqual(comparison["comparison_status"], "unchanged")

    def test_month_over_month_prev_positive_curr_zero(self):
        """Case 3: Previous > 0, Current = 0: percentage_change = -100, comparison_status is decreased."""
        prev_expenses = [
            self._make_expense("p1", "Previous Groceries", 8000.00, ExpenseCategory.GROCERIES),
        ]
        curr_expenses = []

        comparison = self.service.compare_month_over_month(
            user_id=self.user_id,
            current_year=2026,
            current_month=11,
            current_expenses=curr_expenses,
            previous_expenses=prev_expenses,
        )
        self.assertEqual(comparison["current_total_paisa"], 0)
        self.assertEqual(comparison["previous_total_paisa"], 800000)
        self.assertEqual(comparison["difference_paisa"], -800000)
        self.assertEqual(comparison["difference_pkr"], -8000.00)
        self.assertEqual(comparison["percentage_change"], -100.0)
        self.assertEqual(comparison["comparison_status"], "decreased")

        cat_comp = comparison["category_comparison"][0]
        self.assertEqual(cat_comp["percentage_change"], -100.0)
        self.assertEqual(cat_comp["comparison_status"], "decreased")


class TestBudgetService(unittest.TestCase):
    """Test BudgetService evaluations, limits, pacing, and edge cases."""

    def setUp(self):
        self.service = BudgetService()
        self.user_id = "test_user_budget"

    def _make_budget(self, category: str, limit_pkr: float, month: int = 11, year: int = 2026) -> Budget:
        limit_paisa = pkr_to_paisa(limit_pkr, allow_zero=True)
        return Budget(
            budget_id=f"{self.user_id}_{category}_{year}_{month}",
            user_id=self.user_id,
            category=category,
            monthly_limit=limit_pkr,
            monthly_limit_paisa=limit_paisa,
            month=month,
            year=year,
        )

    def test_normal_budget_utilization(self):
        # Budget = 20,000 PKR (2,000,000 paisa), Spent = 15,000 PKR (1,500,000 paisa) -> 75%
        budget = self._make_budget("Groceries", 20000.00)
        spent_paisa = 1500000
        as_of = datetime(2026, 11, 25, tzinfo=timezone.utc)  # Day 25/30 = 83.3% elapsed

        result = self.service.evaluate_category_budget(
            budget=budget, spent_paisa=spent_paisa, year=2026, month=11, as_of_date=as_of
        )
        self.assertEqual(result["limit_paisa"], 2000000)
        self.assertEqual(result["spent_paisa"], 1500000)
        self.assertEqual(result["remaining_paisa"], 500000)
        self.assertEqual(result["remaining_pkr"], 5000.00)
        self.assertEqual(result["utilization_percentage"], 75.0)
        self.assertFalse(result["is_overspent"])
        self.assertEqual(result["status"], BudgetStatus.ON_TRACK.value)

    def test_exact_100_percent_utilization(self):
        budget = self._make_budget("Fuel", 10000.00)
        spent_paisa = 1000000

        result = self.service.evaluate_category_budget(
            budget=budget, spent_paisa=spent_paisa, year=2026, month=11
        )
        self.assertEqual(result["remaining_paisa"], 0)
        self.assertEqual(result["remaining_pkr"], 0.0)
        self.assertEqual(result["utilization_percentage"], 100.0)
        self.assertFalse(result["is_overspent"])  # 100% exactly is not overspent
        self.assertEqual(result["status"], BudgetStatus.NEAR_LIMIT.value)

    def test_overspending_detection(self):
        budget = self._make_budget("Entertainment", 5000.00)
        spent_paisa = 650000  # PKR 6,500 (130%)

        result = self.service.evaluate_category_budget(
            budget=budget, spent_paisa=spent_paisa, year=2026, month=11
        )
        self.assertEqual(result["remaining_paisa"], -150000)
        self.assertEqual(result["remaining_pkr"], -1500.00)
        self.assertEqual(result["utilization_percentage"], 130.0)
        self.assertTrue(result["is_overspent"])
        self.assertEqual(result["status"], BudgetStatus.EXCEEDED.value)

    def test_missing_budget(self):
        result = self.service.evaluate_category_budget(
            budget=None, spent_paisa=350000, year=2026, month=11
        )
        self.assertEqual(result["limit_paisa"], 0)
        self.assertEqual(result["spent_paisa"], 350000)
        self.assertEqual(result["status"], BudgetStatus.NO_BUDGET.value)
        self.assertTrue(result["is_overspent"])

    def test_zero_limit_budget(self):
        # A mock or external legacy record with 0 limit
        class MockZeroBudget:
            category = "Unbudgeted"
            budget_id = "test_user_budget_Unbudgeted_2026_11"
            monthly_limit_paisa = 0

        budget = MockZeroBudget()
        result = self.service.evaluate_category_budget(
            budget=budget, spent_paisa=100000, year=2026, month=11
        )
        self.assertEqual(result["status"], BudgetStatus.ZERO_LIMIT.value)
        self.assertTrue(result["is_overspent"])

    def test_month_pacing_early_exhaustion_alert(self):
        # Spent 80% of budget by Day 5 of 30 (Day 5 = 16.7% elapsed, Spent = 80%)
        budget = self._make_budget("Groceries", 30000.00)
        spent_paisa = 2400000  # 80%
        day_5 = datetime(2026, 11, 5, tzinfo=timezone.utc)

        result = self.service.evaluate_category_budget(
            budget=budget, spent_paisa=spent_paisa, year=2026, month=11, as_of_date=day_5
        )
        self.assertTrue(result["pacing_alert"])
        self.assertEqual(result["status"], BudgetStatus.PACING_FAST.value)
        self.assertIn("Spending faster than calendar pace", result["warning_message"])

    def test_monthly_status_no_budgets_zero_spending(self):
        """Case 1: User has no configured budgets and 0 expenses -> overall_status is 'no_budget'."""
        result = self.service.get_monthly_budget_status(
            user_id=self.user_id,
            year=2026,
            month=11,
            budgets=[],
            expenses=[],
        )
        self.assertEqual(result["overall_status"], BudgetStatus.NO_BUDGET.value)
        self.assertEqual(result["total_budget_pkr"], 0.0)
        self.assertEqual(result["total_spent_pkr"], 0.0)
        self.assertEqual(result["total_remaining_pkr"], 0.0)
        self.assertEqual(result["overall_utilization_percentage"], 0.0)
        self.assertEqual(result["categories_monitored"], 0)

    def test_monthly_status_no_budgets_positive_spending(self):
        """Case 2: User has no configured budgets but positive spending -> overall_status is 'no_budget', actual spending preserved."""
        expenses = [
            Expense(
                expense_id="exp_1",
                user_id=self.user_id,
                title="Groceries",
                amount=5000.0,
                amount_paisa=500000,
                category=ExpenseCategory.GROCERIES,
            )
        ]
        result = self.service.get_monthly_budget_status(
            user_id=self.user_id,
            year=2026,
            month=11,
            budgets=[],
            expenses=expenses,
        )
        self.assertEqual(result["overall_status"], BudgetStatus.NO_BUDGET.value)
        self.assertEqual(result["total_budget_pkr"], 0.0)
        self.assertEqual(result["total_spent_pkr"], 5000.0)
        self.assertEqual(result["total_remaining_pkr"], -5000.0)
        self.assertEqual(result["overall_utilization_percentage"], 0.0)
        self.assertEqual(len(result["category_details"]), 1)
        self.assertEqual(result["category_details"][0]["status"], BudgetStatus.NO_BUDGET.value)

    def test_monthly_status_zero_limit_budget(self):
        """Case 3: Configured budget exists with 0 PKR limit -> overall_status is 'zero_limit'."""
        class MockZeroBudget:
            category = "Unbudgeted"
            budget_id = "test_user_budget_Unbudgeted_2026_11"
            monthly_limit_paisa = 0

        budget = MockZeroBudget()
        result = self.service.get_monthly_budget_status(
            user_id=self.user_id,
            year=2026,
            month=11,
            budgets=[budget],
            expenses=[],
        )
        self.assertEqual(result["overall_status"], BudgetStatus.ZERO_LIMIT.value)
        self.assertEqual(result["total_budget_pkr"], 0.0)

    def test_monthly_status_normal_budget_on_track(self):
        """Case 4: Normal positive budget with utilization < 85% -> overall_status is 'on_track'."""
        budget = self._make_budget("Groceries", 30000.0)
        expenses = [
            Expense(
                expense_id="exp_1",
                user_id=self.user_id,
                title="Milk",
                amount=10000.0,
                amount_paisa=1000000,
                category=ExpenseCategory.GROCERIES,
            )
        ]
        as_of = datetime(2026, 11, 28, tzinfo=timezone.utc)
        result = self.service.get_monthly_budget_status(
            user_id=self.user_id,
            year=2026,
            month=11,
            budgets=[budget],
            expenses=expenses,
            as_of_date=as_of,
        )
        self.assertEqual(result["overall_status"], BudgetStatus.ON_TRACK.value)
        self.assertEqual(result["total_budget_pkr"], 30000.0)
        self.assertEqual(result["total_spent_pkr"], 10000.0)
        self.assertEqual(result["total_remaining_pkr"], 20000.0)
        self.assertEqual(result["overall_utilization_percentage"], 33.33)

    def test_monthly_status_budget_exceeded(self):
        """Case 5: Normal positive budget where spending exceeds limit -> overall_status is 'exceeded'."""
        budget = self._make_budget("Fuel", 10000.0)
        expenses = [
            Expense(
                expense_id="exp_1",
                user_id=self.user_id,
                title="Petrol",
                amount=12000.0,
                amount_paisa=1200000,
                category=ExpenseCategory.TRANSPORT,
            )
        ]
        result = self.service.get_monthly_budget_status(
            user_id=self.user_id,
            year=2026,
            month=11,
            budgets=[budget],
            expenses=expenses,
        )
        self.assertEqual(result["overall_status"], BudgetStatus.EXCEEDED.value)
        self.assertEqual(result["total_budget_pkr"], 10000.0)
        self.assertEqual(result["total_spent_pkr"], 12000.0)
        self.assertEqual(result["total_remaining_pkr"], -2000.0)
        self.assertEqual(result["overall_utilization_percentage"], 120.0)


class TestAnomalyService(unittest.TestCase):
    """Test AnomalyService statistical IQR fences and utility surges."""

    def setUp(self):
        self.service = AnomalyService()
        self.user_id = "test_user_anomaly"

    def _make_expense(self, eid: str, title: str, amount_pkr: float, category: ExpenseCategory) -> Expense:
        paisa = pkr_to_paisa(amount_pkr)
        return Expense(
            expense_id=eid,
            user_id=self.user_id,
            title=title,
            amount=amount_pkr,
            amount_paisa=paisa,
            category=category,
            expense_date=datetime(2026, 11, 10, tzinfo=timezone.utc),
        )

    def test_empty_expenses_anomaly_check(self):
        res = self.service.detect_transaction_anomalies([])
        self.assertEqual(res["total_evaluated"], 0)
        self.assertEqual(res["anomalies_detected"], 0)
        self.assertEqual(res["anomalies"], [])

    def test_insufficient_history(self):
        # Only 3 transactions (minimum required is 5)
        expenses = [
            self._make_expense("e1", "Lunch", 500.0, ExpenseCategory.OTHER),
            self._make_expense("e2", "Tea", 300.0, ExpenseCategory.OTHER),
            self._make_expense("e3", "Snacks", 400.0, ExpenseCategory.OTHER),
        ]
        res = self.service.detect_transaction_anomalies(expenses, min_samples=5)
        self.assertEqual(res["anomalies_detected"], 0)
        self.assertEqual(len(res["insufficient_history_categories"]), 1)
        self.assertEqual(res["insufficient_history_categories"][0]["sample_count"], 3)

    def test_iqr_outlier_detection(self):
        # Normal grocery purchases around 1,000 - 1,500 PKR
        # One anomalous purchase of PKR 25,000
        expenses = [
            self._make_expense("g1", "Milk & Eggs", 1000.0, ExpenseCategory.GROCERIES),
            self._make_expense("g2", "Bread & Butter", 1200.0, ExpenseCategory.GROCERIES),
            self._make_expense("g3", "Vegetables", 1100.0, ExpenseCategory.GROCERIES),
            self._make_expense("g4", "Fruits", 1400.0, ExpenseCategory.GROCERIES),
            self._make_expense("g5", "Chicken", 1500.0, ExpenseCategory.GROCERIES),
            self._make_expense("g6", "Spices", 1300.0, ExpenseCategory.GROCERIES),
            self._make_expense("g7", "Bulk imported saffron & olive oil", 25000.0, ExpenseCategory.GROCERIES),
        ]
        res = self.service.detect_transaction_anomalies(expenses, min_samples=5)
        self.assertEqual(res["anomalies_detected"], 1)
        anomaly = res["anomalies"][0]
        self.assertEqual(anomaly["expense_id"], "g7")
        self.assertEqual(anomaly["amount_pkr"], 25000.0)
        self.assertEqual(anomaly["category"], ExpenseCategory.GROCERIES.value)
        self.assertEqual(anomaly["severity"], AnomalySeverity.CRITICAL.value)

    def test_iqr_zero_iqr_identical_values(self):
        # 10 identical expenses of PKR 100.0 (IQR = 0)
        # Minor fluctuation of PKR 100.50 should NOT be flagged as anomaly
        # Real spike of PKR 500.0 SHOULD be flagged as anomaly
        expenses = [
            self._make_expense(f"m{i}", "Milk Pack", 100.0, ExpenseCategory.GROCERIES)
            for i in range(10)
        ] + [
            self._make_expense("m_minor", "Butter", 100.5, ExpenseCategory.GROCERIES),
            self._make_expense("m_spike", "Bulk Olive Oil", 500.0, ExpenseCategory.GROCERIES),
        ]
        res = self.service.detect_transaction_anomalies(expenses, min_samples=5)
        self.assertEqual(res["anomalies_detected"], 1)
        self.assertEqual(res["anomalies"][0]["expense_id"], "m_spike")
        self.assertEqual(res["anomalies"][0]["amount_pkr"], 500.0)

    def test_utility_bill_surge(self):
        # Historical electricity bills: 8,000, 8,500, 9,000 (Average = 8,500)
        # Current month: 18,000 (+111.8% spike)
        hist_paisa = [800000, 850000, 900000]
        current_paisa = 1800000

        result = self.service.detect_category_monthly_spike(
            current_month_paisa=current_paisa,
            historical_monthly_paisa=hist_paisa,
            category_name=ExpenseCategory.ELECTRICITY.value,
            threshold_percentage=40.0,
            min_historical_months=2,
        )
        self.assertTrue(result["is_spike"])
        self.assertEqual(result["severity"], AnomalySeverity.CRITICAL.value)
        self.assertGreater(result["percentage_increase"], 100.0)
        self.assertIn("Utility surge warning", result["explanation"])

    def test_utility_normal_variation_no_spike(self):
        # Historical: 10,000, 10,500, 11,000. Current: 11,200 (+6.7% increase, below 40% threshold)
        hist_paisa = [1000000, 1050000, 1100000]
        current_paisa = 1120000

        result = self.service.detect_category_monthly_spike(
            current_month_paisa=current_paisa,
            historical_monthly_paisa=hist_paisa,
            category_name=ExpenseCategory.ELECTRICITY.value,
            threshold_percentage=40.0,
            min_historical_months=2,
        )
        self.assertFalse(result["is_spike"])
        self.assertIsNone(result["severity"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
