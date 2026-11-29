"""Budget Monitoring Service for KharchaAI.

Provides deterministic budget tracking, category utilization, overspending alerts,
and spending pace calculation relative to elapsed calendar days in the month.
Uses pure integer Paisa arithmetic. Zero floating-point drift.
"""

import calendar
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from enum import Enum
from typing import Dict, List, Optional, Any

from app.core.currency import paisa_to_pkr, paisa_to_pkr_float, pkr_to_paisa
from app.models.budget import Budget
from app.models.expense import Expense
from app.repositories.budget_repository import BudgetRepository, budget_repo
from app.repositories.expense_repository import ExpenseRepository, expense_repo


class BudgetStatus(str, Enum):
    ON_TRACK = "on_track"
    PACING_FAST = "pacing_fast"
    NEAR_LIMIT = "near_limit"  # >= 85% used but <= 100%
    EXCEEDED = "exceeded"      # > 100%
    NO_BUDGET = "no_budget"
    ZERO_LIMIT = "zero_limit"


class BudgetService:
    def __init__(
        self,
        budget_repository: Optional[BudgetRepository] = None,
        expense_repository: Optional[ExpenseRepository] = None,
    ):
        self._budget_repo = budget_repository or budget_repo
        self._expense_repo = expense_repository or expense_repo

    def evaluate_category_budget(
        self,
        budget: Optional[Budget],
        spent_paisa: int,
        year: int,
        month: int,
        as_of_date: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Evaluate a single category's budget against actual spending in paisa.

        Args:
            budget: Budget object or None if no budget was configured.
            spent_paisa: Total integer paisa spent in this category.
            year: Calendar year.
            month: Calendar month (1-12).
            as_of_date: Current evaluation date for month-pacing calculation.

        Returns:
            Structured status with paisa/PKR values, utilization %, and pacing evaluation.
        """
        now = as_of_date or datetime.now(timezone.utc)
        _, total_days_in_month = calendar.monthrange(year, month)

        # Calculate day of month for pacing (capped at total_days_in_month)
        if now.year == year and now.month == month:
            current_day = min(now.day, total_days_in_month)
        elif (now.year > year) or (now.year == year and now.month > month):
            current_day = total_days_in_month
        else:
            current_day = 1

        elapsed_month_pct = float(
            ((Decimal(current_day) / Decimal(total_days_in_month)) * Decimal(100)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
        )

        # Case 1: No Budget configured
        if budget is None:
            return {
                "category": None,
                "budget_id": None,
                "limit_paisa": 0,
                "limit_pkr": 0.0,
                "spent_paisa": spent_paisa,
                "spent_pkr": paisa_to_pkr_float(spent_paisa),
                "remaining_paisa": -spent_paisa,
                "remaining_pkr": -paisa_to_pkr_float(spent_paisa),
                "utilization_percentage": 0.0,
                "elapsed_month_percentage": elapsed_month_pct,
                "status": BudgetStatus.NO_BUDGET.value,
                "is_overspent": spent_paisa > 0,
                "pacing_alert": False,
                "warning_message": "No monthly budget configured for this category.",
            }

        limit_paisa = budget.monthly_limit_paisa

        # Case 2: Zero Limit Budget
        if limit_paisa == 0:
            is_over = spent_paisa > 0
            return {
                "category": budget.category,
                "budget_id": budget.budget_id,
                "limit_paisa": 0,
                "limit_pkr": 0.0,
                "spent_paisa": spent_paisa,
                "spent_pkr": paisa_to_pkr_float(spent_paisa),
                "remaining_paisa": -spent_paisa,
                "remaining_pkr": -paisa_to_pkr_float(spent_paisa),
                "utilization_percentage": 100.0 if spent_paisa > 0 else 0.0,
                "elapsed_month_percentage": elapsed_month_pct,
                "status": BudgetStatus.ZERO_LIMIT.value,
                "is_overspent": is_over,
                "pacing_alert": is_over,
                "warning_message": "Budget limit is PKR 0. Any spending is an immediate overrun.",
            }

        # Case 3: Normal Positive Budget
        remaining_paisa = limit_paisa - spent_paisa
        is_over = spent_paisa > limit_paisa

        util_dec = (
            (Decimal(spent_paisa) / Decimal(limit_paisa)) * Decimal(100)
        ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        utilization_pct = float(util_dec)

        # Determine status and pacing
        pacing_alert = False
        warning_message: Optional[str] = None

        if is_over:
            status = BudgetStatus.EXCEEDED
            over_pkr = paisa_to_pkr_float(spent_paisa - limit_paisa)
            warning_message = f"Budget exceeded by PKR {over_pkr:,.2f} ({utilization_pct:.1f}% used)."
        elif utilization_pct >= 85.0:
            status = BudgetStatus.NEAR_LIMIT
            warning_message = f"Budget nearing limit: {utilization_pct:.1f}% utilized with {total_days_in_month - current_day} days remaining."
        elif utilization_pct > (elapsed_month_pct + 15.0) and current_day < total_days_in_month:
            # Spending pace significantly exceeds time elapsed
            status = BudgetStatus.PACING_FAST
            pacing_alert = True
            warning_message = (
                f"Spending faster than calendar pace: {utilization_pct:.1f}% budget spent "
                f"while only {elapsed_month_pct:.1f}% of month has elapsed (Day {current_day}/{total_days_in_month})."
            )
        else:
            status = BudgetStatus.ON_TRACK

        return {
            "category": budget.category,
            "budget_id": budget.budget_id,
            "limit_paisa": limit_paisa,
            "limit_pkr": paisa_to_pkr_float(limit_paisa),
            "spent_paisa": spent_paisa,
            "spent_pkr": paisa_to_pkr_float(spent_paisa),
            "remaining_paisa": remaining_paisa,
            "remaining_pkr": (
                paisa_to_pkr_float(remaining_paisa)
                if remaining_paisa >= 0
                else -paisa_to_pkr_float(abs(remaining_paisa))
            ),
            "utilization_percentage": utilization_pct,
            "elapsed_month_percentage": elapsed_month_pct,
            "status": status.value,
            "is_overspent": is_over,
            "pacing_alert": pacing_alert,
            "warning_message": warning_message,
        }

    def get_monthly_budget_status(
        self,
        user_id: str,
        year: int,
        month: int,
        budgets: Optional[List[Budget]] = None,
        expenses: Optional[List[Expense]] = None,
        as_of_date: Optional[datetime] = None,
    ) -> Dict[str, Any]:
        """Calculate complete monthly budget overview across all user categories.

        Aggregates overall budget health, category-by-category status, overspending totals,
        and early warning pacing flags.
        """
        if budgets is None:
            budgets = self._budget_repo.list_budgets(user_id=user_id, month=month, year=year)

        if expenses is None:
            _, last_day = calendar.monthrange(year, month)
            start_date = datetime(year, month, 1, 0, 0, 0, tzinfo=timezone.utc)
            end_date = datetime(year, month, last_day, 23, 59, 59, tzinfo=timezone.utc)
            expenses = self._expense_repo.list_expenses(
                user_id=user_id, start_date=start_date, end_date=end_date, limit=1000
            )

        # Aggregate actual spending per category in paisa
        cat_spending: Dict[str, int] = {}
        for exp in expenses:
            cat_name = (
                exp.category.value if hasattr(exp.category, "value") else str(exp.category)
            )
            cat_spending[cat_name] = cat_spending.get(cat_name, 0) + exp.amount_paisa

        # Map configured budgets
        budget_map: Dict[str, Budget] = {b.category: b for b in budgets}

        # Union of all categories with either a budget or actual spending
        all_categories = sorted(set(budget_map.keys()) | set(cat_spending.keys()))

        total_limit_paisa = sum(b.monthly_limit_paisa for b in budgets)
        total_spent_paisa = sum(exp.amount_paisa for exp in expenses)
        total_remaining_paisa = total_limit_paisa - total_spent_paisa

        category_statuses = []
        overspent_categories = []
        pacing_alerts = []

        for cat in all_categories:
            b_obj = budget_map.get(cat)
            s_paisa = cat_spending.get(cat, 0)
            status_eval = self.evaluate_category_budget(
                budget=b_obj,
                spent_paisa=s_paisa,
                year=year,
                month=month,
                as_of_date=as_of_date,
            )
            # Ensure category name is always populated
            if status_eval["category"] is None:
                status_eval["category"] = cat

            category_statuses.append(status_eval)

            if status_eval["is_overspent"]:
                overspent_categories.append(status_eval)
            if status_eval["pacing_alert"]:
                pacing_alerts.append(status_eval)

        # Overall Utilization Percentage and Status
        if not budgets:
            # Case 1: No budget records configured for this month
            overall_utilization_pct = 0.0
            overall_status = BudgetStatus.NO_BUDGET.value
        elif total_limit_paisa == 0:
            # Case 2: Configured budget(s) exist but aggregate limit is zero
            overall_utilization_pct = 100.0 if total_spent_paisa > 0 else 0.0
            overall_status = BudgetStatus.ZERO_LIMIT.value
        else:
            # Case 3: Positive configured budget limit
            total_util_dec = (
                (Decimal(total_spent_paisa) / Decimal(total_limit_paisa)) * Decimal(100)
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            overall_utilization_pct = float(total_util_dec)

            if total_spent_paisa > total_limit_paisa:
                overall_status = BudgetStatus.EXCEEDED.value
            elif overall_utilization_pct >= 85.0:
                overall_status = BudgetStatus.NEAR_LIMIT.value
            elif len(pacing_alerts) > 0:
                overall_status = BudgetStatus.PACING_FAST.value
            else:
                overall_status = BudgetStatus.ON_TRACK.value

        return {
            "user_id": user_id,
            "period": {"year": year, "month": month},
            "total_budget_paisa": total_limit_paisa,
            "total_budget_pkr": paisa_to_pkr_float(total_limit_paisa),
            "total_spent_paisa": total_spent_paisa,
            "total_spent_pkr": paisa_to_pkr_float(total_spent_paisa),
            "total_remaining_paisa": total_remaining_paisa,
            "total_remaining_pkr": (
                paisa_to_pkr_float(total_remaining_paisa)
                if total_remaining_paisa >= 0
                else -paisa_to_pkr_float(abs(total_remaining_paisa))
            ),
            "overall_utilization_percentage": overall_utilization_pct,
            "overall_status": overall_status,
            "categories_monitored": len(category_statuses),
            "overspent_count": len(overspent_categories),
            "pacing_alert_count": len(pacing_alerts),
            "category_details": category_statuses,
            "overspent_categories": overspent_categories,
            "pacing_alerts": pacing_alerts,
        }


budget_service = BudgetService()
