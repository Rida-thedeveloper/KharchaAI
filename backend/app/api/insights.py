"""Financial insights and recommendations endpoints."""

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import get_current_user, AuthenticatedUser
from app.models.insight import Insight, InsightStatus, InsightUpdate
from app.repositories.insight_repository import insight_repo

router = APIRouter(prefix="/insights", tags=["Insights"])


@router.get("", response_model=List[Insight])
def list_insights(
    status_filter: Optional[InsightStatus] = Query(None, alias="status", description="Filter by status"),
    limit: int = Query(20, ge=1, le=100, description="Max results"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List financial insights and alerts for the authenticated user."""
    return insight_repo.list_insights(
        user_id=current_user.user_id,
        status=status_filter,
        limit=limit,
    )


@router.get("/{insight_id}", response_model=Insight)
def get_insight(
    insight_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Retrieve an insight by ID."""
    insight = insight_repo.get_insight(insight_id, user_id=current_user.user_id)
    if not insight:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Insight '{insight_id}' not found or access denied.",
        )
    return insight


@router.patch("/{insight_id}/status", response_model=Insight)
def update_insight_status(
    insight_id: str,
    status_update: InsightUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update status of an insight (e.g. mark as read, dismissed, or actioned)."""
    existing = insight_repo.get_insight(insight_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Insight '{insight_id}' not found or access denied.",
        )

    updated = insight_repo.update_insight_status(
        insight_id=insight_id,
        status=status_update.status,
        user_id=current_user.user_id,
    )
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update insight status.",
        )
    return updated
