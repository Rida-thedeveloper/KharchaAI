"""Budget management endpoints."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user, AuthenticatedUser
from app.core.categories import normalize_category
from app.models.budget import Budget, BudgetCreate, BudgetUpdate
from app.repositories.budget_repository import budget_repo

router = APIRouter(prefix="/budgets", tags=["Budgets"])


@router.post("", response_model=Budget, status_code=status.HTTP_201_CREATED)
def create_or_update_budget(
    budget_in: BudgetCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Set or update a monthly category budget.

    Category is normalized to canonical format. User identity is bound to authenticated user.
    """
    budget_in.user_id = current_user.user_id
    cat_enum = normalize_category(budget_in.category)
    budget_in.category = cat_enum.value

    try:
        return budget_repo.create_or_update_budget(budget_in)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save budget.",
        )


@router.get("", response_model=List[Budget])
def list_budgets(
    month: Optional[int] = Query(None, ge=1, le=12, description="Filter by calendar month"),
    year: Optional[int] = Query(None, ge=2020, le=2100, description="Filter by calendar year"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List budgets configured by the authenticated user."""
    return budget_repo.list_budgets(user_id=current_user.user_id, month=month, year=year)


@router.get("/{budget_id}", response_model=Budget)
def get_budget(
    budget_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Retrieve a budget by ID owned by the authenticated user."""
    budget = budget_repo.get_budget(budget_id, user_id=current_user.user_id)
    if not budget:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Budget '{budget_id}' not found or access denied.",
        )
    return budget


@router.patch("/{budget_id}", response_model=Budget)
def update_budget(
    budget_id: str,
    budget_update: BudgetUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update a budget owned strictly by the authenticated user."""
    existing = budget_repo.get_budget(budget_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Budget '{budget_id}' not found or access denied.",
        )

    # Use create_or_update to apply changes while keeping ID deterministic
    new_limit = (
        budget_update.monthly_limit
        if budget_update.monthly_limit is not None
        else existing.monthly_limit
    )
    new_cat = (
        normalize_category(budget_update.category).value
        if budget_update.category is not None
        else existing.category
    )

    updated_create = BudgetCreate(
        user_id=current_user.user_id,
        category=new_cat,
        monthly_limit=new_limit,
        currency=existing.currency,
        month=existing.month,
        year=existing.year,
    )
    return budget_repo.create_or_update_budget(updated_create)


@router.delete("/{budget_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_budget(
    budget_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Delete a budget owned strictly by the authenticated user."""
    existing = budget_repo.get_budget(budget_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Budget '{budget_id}' not found or access denied.",
        )

    deleted = budget_repo.delete_budget(budget_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete budget record.",
        )
    return None
