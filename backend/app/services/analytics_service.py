"""Analytics Service for KharchaAI.

Provides deterministic financial analytics and aggregations using pure integer Paisa
arithmetic and Python Decimal calculations. Zero floating-point calculation drift.
Designed for consumption by REST API routers, Gemini Agent function tools, and tests.
"""

import calendar
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional, Any

from app.core.currency import paisa_to_pkr, paisa_to_pkr_float, pkr_to_paisa
from app.models.expense import Expense, ExpenseCategory
from app.repositories.expense_repository import ExpenseRepository, expense_repo


class AnalyticsService:
    def __init__(self, repository: Optional[ExpenseRepository] = None):
        self._repo = repository or expense_repo

    def get_monthly_total_paisa(self, expenses: List[Expense]) -> int:
        """Sum total expenses in integer paisa using integer addition."""
        return sum(e.amount_paisa for e in expenses)

    def calculate_monthly_summary(
        self,
        user_id: str,
        year: int,
        month: int,
        expenses: Optional[List[Expense]] = None,
    ) -> Dict[str, Any]:
        """Calculate complete monthly financial summary for a user.

        Args:
            user_id: The unique ID of the user.
            year: Calendar year (e.g. 2026).
            month: Calendar month (1-12).
            expenses: Optional pre-fetched list of Expense objects. If None, fetched via repository.

        Returns:
            Dict containing total expenses, transaction count, average transaction,
            category breakdown, top merchants, and human-readable PKR figures.
        """
        if expenses is None:
            expenses = self._fetch_expenses_for_month(user_id, year, month)

        total_transactions = len(expenses)
        if total_transactions == 0:
            return {
                "user_id": user_id,
                "year": year,
                "month": month,
                "total_transactions": 0,
                "total_expense_paisa": 0,
                "total_expense_pkr": 0.0,
                "average_transaction_paisa": 0,
                "average_transaction_pkr": 0.0,
                "category_breakdown": {},
                "top_categories": [],
                "top_merchants": [],
            }

        total_paisa = self.get_monthly_total_paisa(expenses)

        # Average transaction using Decimal rounding to nearest integer paisa
        avg_dec = (Decimal(total_paisa) / Decimal(total_transactions)).quantize(
            Decimal("1"), rounding=ROUND_HALF_UP
        )
        avg_paisa = int(avg_dec)

        # Category Breakdown
        cat_paisa: Dict[str, int] = {}
        cat_counts: Dict[str, int] = {}
        merchant_paisa: Dict[str, int] = {}

        for exp in expenses:
            cat_name = (
                exp.category.value if hasattr(exp.category, "value") else str(exp.category)
            )
            cat_paisa[cat_name] = cat_paisa.get(cat_name, 0) + exp.amount_paisa
            cat_counts[cat_name] = cat_counts.get(cat_name, 0) + 1

            if exp.merchant and exp.merchant.strip():
                clean_m = exp.merchant.strip()
                merchant_paisa[clean_m] = merchant_paisa.get(clean_m, 0) + exp.amount_paisa

        # Build category details with percentage
        category_breakdown = {}
        for cat, amt_paisa in cat_paisa.items():
            pct = float(
                ((Decimal(amt_paisa) / Decimal(total_paisa)) * Decimal(100)).quantize(
                    Decimal("0.01"), rounding=ROUND_HALF_UP
                )
            )
            category_breakdown[cat] = {
                "amount_paisa": amt_paisa,
                "amount_pkr": paisa_to_pkr_float(amt_paisa),
                "transaction_count": cat_counts[cat],
                "percentage_of_total": pct,
            }

        # Top categories sorted by amount_paisa descending
        top_categories = sorted(
            [
                {
                    "category": k,
                    "amount_paisa": v["amount_paisa"],
                    "amount_pkr": v["amount_pkr"],
                    "percentage_of_total": v["percentage_of_total"],
                }
                for k, v in category_breakdown.items()
            ],
            key=lambda x: x["amount_paisa"],
            reverse=True,
        )

        # Top merchants sorted by amount_paisa descending
        top_merchants = sorted(
            [
                {
                    "merchant": m,
                    "amount_paisa": amt,
                    "amount_pkr": paisa_to_pkr_float(amt),
                }
                for m, amt in merchant_paisa.items()
            ],
            key=lambda x: x["amount_paisa"],
            reverse=True,
        )[:5]

        return {
            "user_id": user_id,
            "year": year,
            "month": month,
            "total_transactions": total_transactions,
            "total_expense_paisa": total_paisa,
            "total_expense_pkr": paisa_to_pkr_float(total_paisa),
            "average_transaction_paisa": avg_paisa,
            "average_transaction_pkr": paisa_to_pkr_float(avg_paisa),
            "category_breakdown": category_breakdown,
            "top_categories": top_categories,
            "top_merchants": top_merchants,
        }

    def compare_month_over_month(
        self,
        user_id: str,
        current_year: int,
        current_month: int,
        current_expenses: Optional[List[Expense]] = None,
        previous_expenses: Optional[List[Expense]] = None,
    ) -> Dict[str, Any]:
        """Compare spending between current month and previous month.

        Calculates absolute difference in paisa/PKR and percentage change.
        Zero floating point drift.
        """
        # Determine previous month and year
        if current_month == 1:
            prev_year = current_year - 1
            prev_month = 12
        else:
            prev_year = current_year
            prev_month = current_month - 1

        curr_summary = self.calculate_monthly_summary(
            user_id, current_year, current_month, current_expenses
        )
        prev_summary = self.calculate_monthly_summary(
            user_id, prev_year, prev_month, previous_expenses
        )

        curr_paisa = curr_summary["total_expense_paisa"]
        prev_paisa = prev_summary["total_expense_paisa"]
        diff_paisa = curr_paisa - prev_paisa

        # Mathematical precision for zero baseline comparisons
        if prev_paisa == 0 and curr_paisa > 0:
            percentage_change = None
            comparison_status = "new_spending"
        elif prev_paisa == 0 and curr_paisa == 0:
            percentage_change = 0.0
            comparison_status = "unchanged"
        elif prev_paisa > 0 and curr_paisa == 0:
            percentage_change = -100.0
            comparison_status = "decreased"
        else:
            pct_dec = (
                (Decimal(diff_paisa) / Decimal(prev_paisa)) * Decimal(100)
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            percentage_change = float(pct_dec)
            if diff_paisa > 0:
                comparison_status = "increased"
            elif diff_paisa < 0:
                comparison_status = "decreased"
            else:
                comparison_status = "unchanged"

        # Category-level comparison
        all_categories = set(curr_summary["category_breakdown"].keys()) | set(
            prev_summary["category_breakdown"].keys()
        )
        category_comparison = []

        for cat in sorted(all_categories):
            c_p = (
                curr_summary["category_breakdown"]
                .get(cat, {})
                .get("amount_paisa", 0)
            )
            p_p = (
                prev_summary["category_breakdown"]
                .get(cat, {})
                .get("amount_paisa", 0)
            )
            d_p = c_p - p_p

            if p_p == 0 and c_p > 0:
                cat_pct = None
                cat_status = "new_spending"
            elif p_p == 0 and c_p == 0:
                cat_pct = 0.0
                cat_status = "unchanged"
            elif p_p > 0 and c_p == 0:
                cat_pct = -100.0
                cat_status = "decreased"
            else:
                cat_pct_dec = (
                    (Decimal(d_p) / Decimal(p_p)) * Decimal(100)
                ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                cat_pct = float(cat_pct_dec)
                if d_p > 0:
                    cat_status = "increased"
                elif d_p < 0:
                    cat_status = "decreased"
                else:
                    cat_status = "unchanged"

            category_comparison.append(
                {
                    "category": cat,
                    "current_paisa": c_p,
                    "current_pkr": paisa_to_pkr_float(c_p),
                    "previous_paisa": p_p,
                    "previous_pkr": paisa_to_pkr_float(p_p),
                    "difference_paisa": d_p,
                    "difference_pkr": paisa_to_pkr_float(d_p) if d_p >= 0 else -paisa_to_pkr_float(abs(d_p)),
                    "percentage_change": cat_pct,
                    "comparison_status": cat_status,
                }
            )

        return {
            "user_id": user_id,
            "current_period": {"year": current_year, "month": current_month},
            "previous_period": {"year": prev_year, "month": prev_month},
            "current_total_paisa": curr_paisa,
            "current_total_pkr": paisa_to_pkr_float(curr_paisa),
            "previous_total_paisa": prev_paisa,
            "previous_total_pkr": paisa_to_pkr_float(prev_paisa),
            "difference_paisa": diff_paisa,
            "difference_pkr": (
                paisa_to_pkr_float(diff_paisa)
                if diff_paisa >= 0
                else -paisa_to_pkr_float(abs(diff_paisa))
            ),
            "percentage_change": percentage_change,
            "comparison_status": comparison_status,
            "category_comparison": category_comparison,
        }

    def _fetch_expenses_for_month(
        self, user_id: str, year: int, month: int
    ) -> List[Expense]:
        """Fetch expenses from repository bounded strictly within the specified month."""
        _, last_day = calendar.monthrange(year, month)
        start_date = datetime(year, month, 1, 0, 0, 0, tzinfo=timezone.utc)
        end_date = datetime(year, month, last_day, 23, 59, 59, tzinfo=timezone.utc)
        return self._repo.list_expenses(
            user_id=user_id,
            start_date=start_date,
            end_date=end_date,
            limit=1000,
        )


analytics_service = AnalyticsService()
