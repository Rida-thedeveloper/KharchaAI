"""Deterministic Tool Functions for the KharchaAI Financial Auditor Agent.

These tools wrap Phase 1 deterministic engines (AnalyticsService, BudgetService, AnomalyService)
to provide exact, grounded mathematical figures for the Groq-powered Auditor Agent.
Zero hallucinations, pure integer Paisa precision, and explicit reporting of insufficient data.
"""

import logging
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from app.core.categories import normalize_category
from app.services.analytics_service import AnalyticsService, analytics_service
from app.services.budget_service import BudgetService, budget_service
from app.services.anomaly_service import AnomalyService, anomaly_service

logger = logging.getLogger("kharcha.agent.tools")


class AuditorTools:
    """Encapsulates tool execution scoped to an authenticated user."""

    def __init__(
        self,
        user_id: str,
        analytics: Optional[AnalyticsService] = None,
        budget: Optional[BudgetService] = None,
        anomaly: Optional[AnomalyService] = None,
    ):
        self.user_id = user_id
        self.analytics = analytics or analytics_service
        self.budget = budget or budget_service
        self.anomaly = anomaly or anomaly_service

    def get_monthly_expense_summary(self, month: Optional[int] = None, year: Optional[int] = None) -> Dict[str, Any]:
        """Retrieve total spending and category breakdown for a specific month.

        Args:
            month: Calendar month (1-12). Defaults to current month if omitted.
            year: Calendar year (e.g. 2026). Defaults to current year if omitted.

        Returns:
            Dictionary containing total_expense_pkr, transaction_count, category_breakdown,
            and month-over-month comparison if available.
        """
        now = datetime.now(timezone.utc)
        target_month = int(month) if month is not None else now.month
        target_year = int(year) if year is not None else now.year

        summary = self.analytics.calculate_monthly_summary(
            user_id=self.user_id,
            year=target_year,
            month=target_month,
        )
        comparison = self.analytics.compare_month_over_month(
            user_id=self.user_id,
            current_year=target_year,
            current_month=target_month,
        )

        return {
            "status": "success",
            "user_id": self.user_id,
            "year": target_year,
            "month": target_month,
            "total_expense_pkr": summary.get("total_expense_pkr", 0.0),
            "total_transactions": summary.get("total_transactions", 0),
            "category_breakdown": summary.get("category_breakdown", {}),
            "month_over_month_comparison": comparison,
        }

    def get_budget_status(self, month: Optional[int] = None, year: Optional[int] = None) -> Dict[str, Any]:
        """Retrieve monthly budget limits, actual spending, and pacing status for each category.

        Args:
            month: Calendar month (1-12). Defaults to current month if omitted.
            year: Calendar year (e.g. 2026). Defaults to current year if omitted.

        Returns:
            Dictionary containing overall budget health ('on_track', 'near_limit', 'pacing_fast',
            'exceeded', 'zero_limit', or 'no_budget' if unconfigured), category limits, amount spent,
            remaining budget, utilization percentage, and pacing warnings.
        """
        now = datetime.now(timezone.utc)
        target_month = int(month) if month is not None else now.month
        target_year = int(year) if year is not None else now.year

        status_result = self.budget.get_monthly_budget_status(
            user_id=self.user_id,
            year=target_year,
            month=target_month,
            as_of_date=now,
        )

        overspent = status_result.get("overspent_categories", status_result.get("exceeded_categories", []))
        pacing = status_result.get("pacing_alerts", status_result.get("pacing_alert_categories", []))
        remaining = status_result.get("total_remaining_pkr", status_result.get("remaining_budget_pkr", 0.0))

        return {
            "status": "success",
            "user_id": self.user_id,
            "year": target_year,
            "month": target_month,
            "overall_status": status_result.get("overall_status"),
            "total_budget_pkr": status_result.get("total_budget_pkr", 0.0),
            "total_spent_pkr": status_result.get("total_spent_pkr", 0.0),
            "remaining_budget_pkr": remaining,
            "total_remaining_pkr": remaining,
            "exceeded_categories": overspent,
            "overspent_categories": overspent,
            "pacing_alert_categories": pacing,
            "pacing_alerts": pacing,
            "category_details": status_result.get("category_details", {}),
        }

    def detect_spending_anomalies(self) -> Dict[str, Any]:
        """Analyze actual historical expense records to identify statistical outliers and utility surges.

        Returns:
            Dictionary containing detected anomalies with severity and supporting figures,
            or an explicit list of categories with insufficient historical data.
        """
        expenses = self.analytics._repo.list_expenses(user_id=self.user_id, limit=500)
        report = self.anomaly.detect_transaction_anomalies(expenses=expenses)
        return {
            "status": "success",
            "user_id": self.user_id,
            "anomalies_detected": report.get("anomalies", []),
            "insufficient_history_categories": report.get("insufficient_history_categories", []),
        }

    def get_category_spending_trend(
        self,
        category: str,
        months_back: int = 3,
    ) -> Dict[str, Any]:
        """Analyze historical spending trend for a specific category over past months.

        Args:
            category: The category name (e.g., 'Groceries', 'Electricity', 'Fuel & Transport').
            months_back: Number of past months to inspect (between 1 and 6).

        Returns:
            Dictionary with monthly historical totals and trend classification,
            or an insufficient_data flag if historical records are missing.
        """
        norm_cat = normalize_category(category)
        cat_val = norm_cat.value
        months_count = max(1, min(int(months_back), 6))

        now = datetime.now(timezone.utc)
        monthly_data = []

        curr_year = now.year
        curr_month = now.month

        for _ in range(months_count):
            summary = self.analytics.calculate_monthly_summary(
                user_id=self.user_id,
                year=curr_year,
                month=curr_month,
            )
            cat_entry = summary.get("category_breakdown", {}).get(cat_val)
            amount_pkr = cat_entry.get("amount_pkr", 0.0) if cat_entry else 0.0
            tx_count = cat_entry.get("transaction_count", 0) if cat_entry else 0

            monthly_data.append({
                "year": curr_year,
                "month": curr_month,
                "amount_pkr": amount_pkr,
                "transaction_count": tx_count,
            })

            # Step back one month
            curr_month -= 1
            if curr_month < 1:
                curr_month = 12
                curr_year -= 1

        # Check if historical data is sufficient
        total_historical_records = sum(m["transaction_count"] for m in monthly_data)
        has_sufficient_history = total_historical_records >= 2

        return {
            "status": "success",
            "user_id": self.user_id,
            "category": cat_val,
            "months_analyzed": months_count,
            "history": monthly_data,
            "has_sufficient_history": has_sufficient_history,
            "message": "Sufficient history available." if has_sufficient_history else "Insufficient historical records to determine long-term trend.",
        }
