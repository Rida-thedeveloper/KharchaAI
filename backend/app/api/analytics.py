"""Analytics endpoints providing monthly financial summaries, budget health, and anomaly reports."""

import calendar
from datetime import datetime, timezone
from typing import Any, Dict, Optional
from fastapi import APIRouter, Depends, Query

from app.api.deps import get_current_user, AuthenticatedUser
from app.repositories.budget_repository import budget_repo
from app.repositories.expense_repository import expense_repo
from app.services.analytics_service import analytics_service
from app.services.budget_service import budget_service
from app.services.anomaly_service import anomaly_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/monthly-summary")
def get_monthly_summary(
    month: Optional[int] = Query(None, ge=1, le=12, description="Month (1-12, defaults to current month)"),
    year: Optional[int] = Query(None, ge=2020, le=2100, description="Year (defaults to current year)"),
    compare_previous: bool = Query(True, description="Whether to include month-over-month comparison"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Calculate complete monthly financial summary and optional month-over-month comparison."""
    now = datetime.now(timezone.utc)
    target_month = month or now.month
    target_year = year or now.year

    summary = analytics_service.calculate_monthly_summary(
        user_id=current_user.user_id,
        year=target_year,
        month=target_month,
    )

    if compare_previous:
        comparison = analytics_service.compare_month_over_month(
            user_id=current_user.user_id,
            current_year=target_year,
            current_month=target_month,
        )
        summary["month_over_month_comparison"] = comparison

    return summary


@router.get("/budget-status")
def get_budget_status(
    month: Optional[int] = Query(None, ge=1, le=12, description="Month (1-12)"),
    year: Optional[int] = Query(None, ge=2020, le=2100, description="Year"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Evaluate budget utilization, overspending, and month-pacing alerts across categories."""
    now = datetime.now(timezone.utc)
    target_month = month or now.month
    target_year = year or now.year

    return budget_service.get_monthly_budget_status(
        user_id=current_user.user_id,
        year=target_year,
        month=target_month,
        as_of_date=now,
    )


@router.get("/anomalies")
def get_spending_anomalies(
    month: Optional[int] = Query(None, ge=1, le=12, description="Target month to filter expenses"),
    year: Optional[int] = Query(None, ge=2020, le=2100, description="Target year"),
    min_samples: int = Query(5, ge=2, le=50, description="Minimum historical samples required"),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> Dict[str, Any]:
    """Detect statistical spending anomalies, outliers, and utility surges for the authenticated user."""
    # Fetch user expenses
    if month and year:
        _, last_day = calendar.monthrange(year, month)
        start_date = datetime(year, month, 1, tzinfo=timezone.utc)
        end_date = datetime(year, month, last_day, 23, 59, 59, tzinfo=timezone.utc)
        expenses = expense_repo.list_expenses(
            user_id=current_user.user_id,
            start_date=start_date,
            end_date=end_date,
            limit=500,
        )
    else:
        expenses = expense_repo.list_expenses(
            user_id=current_user.user_id,
            limit=500,
        )

    return anomaly_service.detect_transaction_anomalies(
        expenses=expenses,
        min_samples=min_samples,
    )
