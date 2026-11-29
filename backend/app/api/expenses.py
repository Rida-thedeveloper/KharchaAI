"""Expense management endpoints."""

from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user, AuthenticatedUser
from app.core.categories import normalize_category
from app.models.expense import Expense, ExpenseCreate, ExpenseUpdate, ExpenseCategory
from app.repositories.expense_repository import expense_repo

router = APIRouter(prefix="/expenses", tags=["Expenses"])


@router.post("", response_model=Expense, status_code=status.HTTP_201_CREATED)
def create_expense(
    expense_in: ExpenseCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Record a new household expense.

    User identity is bound strictly to current_user.user_id regardless of body payload.
    """
    # Enforce authenticated user scope
    expense_in.user_id = current_user.user_id
    try:
        return expense_repo.create_expense(expense_in)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to record expense.",
        )


@router.get("", response_model=List[Expense])
def list_expenses(
    start_date: Optional[datetime] = Query(None, description="Start date filter (UTC)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (UTC)"),
    category: Optional[str] = Query(None, description="Category filter (case-insensitive)"),
    limit: int = Query(50, ge=1, le=200, description="Max results per page"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List paginated expenses owned by the authenticated user with optional filters."""
    cat_enum: Optional[ExpenseCategory] = None
    if category:
        cat_enum = normalize_category(category)

    try:
        return expense_repo.list_expenses(
            user_id=current_user.user_id,
            start_date=start_date,
            end_date=end_date,
            category=cat_enum,
            limit=limit,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve expenses.",
        )


@router.get("/{expense_id}", response_model=Expense)
def get_expense(
    expense_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Retrieve an expense by ID owned by the authenticated user."""
    expense = expense_repo.get_expense(expense_id, user_id=current_user.user_id)
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense '{expense_id}' not found or access denied.",
        )
    return expense


@router.patch("/{expense_id}", response_model=Expense)
def update_expense(
    expense_id: str,
    expense_update: ExpenseUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update an expense owned strictly by the authenticated user."""
    existing = expense_repo.get_expense(expense_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense '{expense_id}' not found or access denied.",
        )

    try:
        updated = expense_repo.update_expense(
            expense_id=expense_id,
            expense_in=expense_update,
            user_id=current_user.user_id,
        )
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Update target not found.",
            )
        return updated
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(
    expense_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Delete an expense owned strictly by the authenticated user."""
    existing = expense_repo.get_expense(expense_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense '{expense_id}' not found or access denied.",
        )

    deleted = expense_repo.delete_expense(expense_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete expense record.",
        )
    return None
