"""Grocery item management endpoints."""

from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user, AuthenticatedUser
from app.models.grocery import GroceryItem, GroceryItemCreate, GroceryItemUpdate
from app.repositories.grocery_repository import grocery_repo

router = APIRouter(prefix="/groceries", tags=["Groceries"])


@router.post("", response_model=GroceryItem, status_code=status.HTTP_201_CREATED)
def add_grocery_item(
    item_in: GroceryItemCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Add a new grocery item to the household inventory or list."""
    item_in.user_id = current_user.user_id
    try:
        return grocery_repo.add_grocery_item(item_in)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save grocery item.",
        )


@router.get("", response_model=List[GroceryItem])
def list_grocery_items(
    start_date: Optional[datetime] = Query(None, description="Start date filter (UTC)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (UTC)"),
    limit: int = Query(50, ge=1, le=200, description="Max results per page"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List grocery items for the authenticated user."""
    return grocery_repo.list_grocery_items(
        user_id=current_user.user_id,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
    )


@router.get("/{item_id}", response_model=GroceryItem)
def get_grocery_item(
    item_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Retrieve a grocery item by ID."""
    item = grocery_repo.get_grocery_item(item_id, user_id=current_user.user_id)
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Grocery item '{item_id}' not found or access denied.",
        )
    return item


@router.patch("/{item_id}", response_model=GroceryItem)
def update_grocery_item(
    item_id: str,
    item_update: GroceryItemUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update a grocery item owned by the authenticated user."""
    existing = grocery_repo.get_grocery_item(item_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Grocery item '{item_id}' not found or access denied.",
        )

    try:
        updated = grocery_repo.update_grocery_item(
            item_id=item_id,
            item_in=item_update,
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


@router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_grocery_item(
    item_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Delete a grocery item owned by the authenticated user."""
    existing = grocery_repo.get_grocery_item(item_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Grocery item '{item_id}' not found or access denied.",
        )

    deleted = grocery_repo.delete_grocery_item(item_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete grocery item.",
        )
    return None
