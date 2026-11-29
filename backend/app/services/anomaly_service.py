"""Spending Anomaly Detection Service for KharchaAI.

Identifies statistically significant spending spikes, unusual utility bills,
and abnormal individual transactions using standard statistical methods (IQR & Z-score).
Requires sufficient sample sizes to prevent false alarms. Never invents baseline data.
Uses pure integer Paisa calculations for monetary aggregation and difference tracking.
"""

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from enum import Enum
import math
from typing import Dict, List, Optional, Any

from app.core.currency import paisa_to_pkr, paisa_to_pkr_float, pkr_to_paisa
from app.models.expense import Expense, ExpenseCategory
from app.repositories.expense_repository import ExpenseRepository, expense_repo


class AnomalySeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class AnomalyType(str, Enum):
    OUTLIER_TRANSACTION = "outlier_transaction"
    CATEGORY_SPIKE = "category_spike"
    UTILITY_SURGE = "utility_surge"


class AnomalyService:
    # Minimum historical transactions required in a category to establish a reliable baseline
    DEFAULT_MIN_SAMPLES = 5

    # Categories classified as household utilities subject to surge analysis
    UTILITY_CATEGORIES = {
        ExpenseCategory.ELECTRICITY.value,
        ExpenseCategory.GAS.value,
        ExpenseCategory.WATER.value,
    }

    def __init__(self, expense_repository: Optional[ExpenseRepository] = None):
        self._expense_repo = expense_repository or expense_repo

    def detect_transaction_anomalies(
        self,
        expenses: List[Expense],
        min_samples: int = DEFAULT_MIN_SAMPLES,
        iqr_multiplier: float = 1.5,
    ) -> Dict[str, Any]:
        """Detect unusually high individual expenses within categories using the IQR method.

        IQR (Interquartile Range) is robust against existing outliers and non-normal distributions.
        Threshold: Q3 + (iqr_multiplier * IQR). Only values strictly above threshold are anomalies.

        Args:
            expenses: Complete list of user expenses to evaluate.
            min_samples: Minimum count of expenses required in a category to evaluate.
            iqr_multiplier: Multiplier for IQR fence (1.5 for moderate, 3.0 for extreme).

        Returns:
            Dict containing detected anomalies, skipped categories, and statistical metadata.
        """
        if not expenses:
            return {
                "total_evaluated": 0,
                "anomalies_detected": 0,
                "anomalies": [],
                "insufficient_history_categories": [],
            }

        # Group expenses by category
        by_category: Dict[str, List[Expense]] = {}
        for exp in expenses:
            cat_name = (
                exp.category.value if hasattr(exp.category, "value") else str(exp.category)
            )
            by_category.setdefault(cat_name, []).append(exp)

        anomalies: List[Dict[str, Any]] = []
        insufficient_categories: List[Dict[str, Any]] = []

        for cat, cat_exps in by_category.items():
            count = len(cat_exps)
            if count < min_samples:
                insufficient_categories.append(
                    {
                        "category": cat,
                        "sample_count": count,
                        "required_samples": min_samples,
                        "reason": f"Only {count} transaction(s) recorded. Minimum {min_samples} required to establish statistical baseline.",
                    }
                )
                continue

            # Extract amounts in paisa and sort
            amounts = sorted([e.amount_paisa for e in cat_exps])

            # Calculate Median, Q1 (25th percentile), Q3 (75th percentile)
            q1 = self._percentile(amounts, 25.0)
            median = self._percentile(amounts, 50.0)
            q3 = self._percentile(amounts, 75.0)
            iqr = q3 - q1

            # When IQR is 0 (e.g. repeated identical expenses like fixed fees or subscriptions),
            # standard IQR fence collapses to Q3. To prevent flagging normal minor variations as anomalies,
            # we apply an effective IQR floor: max(iqr, 10% of median) or minimum 100 paisa (PKR 1.00).
            effective_iqr = max(iqr, int((Decimal(median) * Decimal("0.10")).quantize(Decimal("1"), rounding=ROUND_HALF_UP)), 100)

            # Upper fence in paisa (integer rounded)
            fence_dec = (Decimal(q3) + (Decimal(str(iqr_multiplier)) * Decimal(effective_iqr))).quantize(
                Decimal("1"), rounding=ROUND_HALF_UP
            )
            upper_fence_paisa = int(fence_dec)

            # Check individual expenses against upper fence
            for exp in cat_exps:
                if exp.amount_paisa > upper_fence_paisa:
                    diff_paisa = exp.amount_paisa - median
                    pct_above_median = float(
                        ((Decimal(diff_paisa) / Decimal(median)) * Decimal(100)).quantize(
                            Decimal("0.01"), rounding=ROUND_HALF_UP
                        )
                    ) if median > 0 else 100.0

                    # Assign severity
                    if exp.amount_paisa > (q3 + (3 * effective_iqr)):
                        severity = AnomalySeverity.CRITICAL
                    elif pct_above_median >= 150.0:
                        severity = AnomalySeverity.HIGH
                    elif pct_above_median >= 75.0:
                        severity = AnomalySeverity.MEDIUM
                    else:
                        severity = AnomalySeverity.LOW

                    is_utility = cat in self.UTILITY_CATEGORIES
                    anomaly_type = (
                        AnomalyType.UTILITY_SURGE
                        if is_utility
                        else AnomalyType.OUTLIER_TRANSACTION
                    )

                    anomalies.append(
                        {
                            "expense_id": exp.expense_id,
                            "title": exp.title,
                            "category": cat,
                            "anomaly_type": anomaly_type.value,
                            "severity": severity.value,
                            "amount_paisa": exp.amount_paisa,
                            "amount_pkr": paisa_to_pkr_float(exp.amount_paisa),
                            "category_median_paisa": median,
                            "category_median_pkr": paisa_to_pkr_float(median),
                            "upper_fence_paisa": upper_fence_paisa,
                            "upper_fence_pkr": paisa_to_pkr_float(upper_fence_paisa),
                            "percentage_above_median": pct_above_median,
                            "date": exp.expense_date.isoformat(),
                            "explanation": (
                                f"PKR {paisa_to_pkr_float(exp.amount_paisa):,.2f} for '{exp.title}' is {pct_above_median:.1f}% "
                                f"higher than the category median (PKR {paisa_to_pkr_float(median):,.2f}). "
                                f"Threshold fence is PKR {paisa_to_pkr_float(upper_fence_paisa):,.2f}."
                            ),
                        }
                    )

        # Sort anomalies by severity descending
        severity_rank = {
            AnomalySeverity.CRITICAL.value: 4,
            AnomalySeverity.HIGH.value: 3,
            AnomalySeverity.MEDIUM.value: 2,
            AnomalySeverity.LOW.value: 1,
        }
        anomalies.sort(key=lambda x: severity_rank.get(x["severity"], 0), reverse=True)

        return {
            "total_evaluated": len(expenses),
            "anomalies_detected": len(anomalies),
            "anomalies": anomalies,
            "insufficient_history_categories": insufficient_categories,
        }

    def detect_category_monthly_spike(
        self,
        current_month_paisa: int,
        historical_monthly_paisa: List[int],
        category_name: str,
        threshold_percentage: float = 40.0,
        min_historical_months: int = 2,
    ) -> Dict[str, Any]:
        """Detect if current month spending in a specific category (e.g. Electricity, Groceries)
        spikes significantly compared to historical monthly averages.

        Args:
            current_month_paisa: Current month's total category spending in paisa.
            historical_monthly_paisa: List of previous months' total category spending in paisa.
            category_name: Name of category.
            threshold_percentage: Spike percentage above average to flag (default 40%).
            min_historical_months: Minimum past months required (default 2).

        Returns:
            Structured spike analysis with statistical confidence.
        """
        count = len(historical_monthly_paisa)
        if count < min_historical_months:
            return {
                "category": category_name,
                "is_spike": False,
                "status": "insufficient_history",
                "sample_count": count,
                "required_samples": min_historical_months,
                "reason": (
                    f"Only {count} previous month(s) available for '{category_name}'. "
                    f"Minimum {min_historical_months} required to establish trend."
                ),
            }

        # Calculate historical mean and standard deviation in paisa
        total_hist_paisa = sum(historical_monthly_paisa)
        mean_dec = (Decimal(total_hist_paisa) / Decimal(count)).quantize(
            Decimal("1"), rounding=ROUND_HALF_UP
        )
        mean_paisa = int(mean_dec)

        if mean_paisa == 0:
            is_spike = current_month_paisa > 0
            pct_increase = 100.0 if is_spike else 0.0
            z_score = 0.0
        else:
            diff_paisa = current_month_paisa - mean_paisa
            pct_dec = (
                (Decimal(diff_paisa) / Decimal(mean_paisa)) * Decimal(100)
            ).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            pct_increase = float(pct_dec)

            # Sample standard deviation
            variance = sum(
                (Decimal(x - mean_paisa) ** 2) for x in historical_monthly_paisa
            ) / Decimal(count - 1 if count > 1 else 1)
            std_dev = math.sqrt(float(variance))
            z_score = (
                (float(current_month_paisa - mean_paisa) / std_dev)
                if std_dev > 0
                else 0.0
            )
            is_spike = pct_increase >= threshold_percentage

        severity = AnomalySeverity.LOW.value
        if pct_increase >= 100.0 or z_score >= 2.5:
            severity = AnomalySeverity.CRITICAL.value
        elif pct_increase >= 70.0 or z_score >= 1.8:
            severity = AnomalySeverity.HIGH.value
        elif pct_increase >= 40.0:
            severity = AnomalySeverity.MEDIUM.value

        is_utility = category_name in self.UTILITY_CATEGORIES
        explanation = (
            f"Monthly spending of PKR {paisa_to_pkr_float(current_month_paisa):,.2f} for '{category_name}' is "
            f"{pct_increase:.1f}% higher than the historical monthly average of PKR {paisa_to_pkr_float(mean_paisa):,.2f}."
        )
        if is_utility:
            explanation += " (Utility surge warning: check tariff slab or seasonal unit consumption)."

        return {
            "category": category_name,
            "is_spike": is_spike,
            "status": "evaluated",
            "severity": severity if is_spike else None,
            "current_month_paisa": current_month_paisa,
            "current_month_pkr": paisa_to_pkr_float(current_month_paisa),
            "historical_mean_paisa": mean_paisa,
            "historical_mean_pkr": paisa_to_pkr_float(mean_paisa),
            "percentage_increase": pct_increase,
            "z_score": round(z_score, 2),
            "explanation": explanation if is_spike else f"Spending for '{category_name}' is within normal range.",
        }

    @staticmethod
    def _percentile(sorted_values: List[int], percentile: float) -> int:
        """Calculate percentile from sorted integer values using linear interpolation."""
        if not sorted_values:
            return 0
        k = (len(sorted_values) - 1) * (percentile / 100.0)
        f = math.floor(k)
        c = math.ceil(k)
        if f == c:
            return sorted_values[int(k)]
        d0 = Decimal(sorted_values[f]) * Decimal(str(c - k))
        d1 = Decimal(sorted_values[c]) * Decimal(str(k - f))
        result = (d0 + d1).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
        return int(result)


anomaly_service = AnomalyService()
