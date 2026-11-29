"""User management endpoints."""

from fastapi import APIRouter, Depends, HTTPException, status
from app.api.deps import get_current_user, AuthenticatedUser
from app.models.user import User, UserCreate, UserUpdate
from app.repositories.user_repository import user_repo

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=User)
def get_my_profile(current_user: AuthenticatedUser = Depends(get_current_user)):
    """Retrieve the authenticated user's profile. Creates default profile if first-time user."""
    profile = user_repo.get_user(current_user.user_id)
    if not profile:
        # Auto-provision profile for first-time authenticated users
        name = (current_user.email.split("@")[0] if current_user.email else "KharchaAI User").title()
        profile = user_repo.create_user(
            UserCreate(
                user_id=current_user.user_id,
                name=name,
                preferred_language="roman_urdu",
                currency="PKR",
                household_size=1,
            )
        )
    return profile


@router.patch("/me", response_model=User)
def update_my_profile(
    user_update: UserUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update profile attributes for the authenticated user."""
    existing = user_repo.get_user(current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User profile not found. Please access GET /users/me first.",
        )

    updated = user_repo.update_user(current_user.user_id, user_update)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update user profile.",
        )
    return updated
