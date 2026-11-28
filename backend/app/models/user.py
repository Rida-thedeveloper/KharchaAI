"""User profile model for KharchaAI."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class UserBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100, description="Full or display name")
    preferred_language: str = Field(default="roman_urdu", description="Language preference: 'ur', 'roman_urdu', 'en'")
    currency: str = Field(default="PKR", description="Default operational currency (ISO 4217)")
    household_size: int = Field(default=1, ge=1, le=50, description="Number of family members in household")

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()


class UserCreate(UserBase):
    user_id: Optional[str] = Field(default=None, description="Explicit user identifier (UID/auth provider id)")


class UserUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    preferred_language: Optional[str] = None
    currency: Optional[str] = None
    household_size: Optional[int] = Field(default=None, ge=1, le=50)


class User(UserBase):
    user_id: str = Field(..., description="Unique User ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True
