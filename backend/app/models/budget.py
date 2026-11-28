"""Monthly household budget data models."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class BudgetBase(BaseModel):
    category: str = Field(..., min_length=1, max_length=100, description="Expense category for this budget")
    monthly_limit: float = Field(..., gt=0, description="Monthly spending limit (must be > 0)")
    currency: str = Field(default="PKR", description="Currency ISO code")
    month: int = Field(..., ge=1, le=12, description="Calendar month (1-12)")
    year: int = Field(..., ge=2020, le=2100, description="Calendar year")

    @field_validator("monthly_limit", mode="after")
    @classmethod
    def round_limit(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("monthly_limit must be strictly positive")
        return round(float(v), 2)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()


class BudgetCreate(BudgetBase):
    user_id: str = Field(..., min_length=1, description="Owner user ID")


class BudgetUpdate(BaseModel):
    monthly_limit: Optional[float] = Field(default=None, gt=0)
    category: Optional[str] = None

    @field_validator("monthly_limit", mode="after")
    @classmethod
    def round_update_limit(cls, v: Optional[float]) -> Optional[float]:
        if v is not None:
            if v <= 0:
                raise ValueError("monthly_limit must be strictly positive")
            return round(float(v), 2)
        return v


class Budget(BudgetBase):
    budget_id: str = Field(..., description="Unique Budget document ID")
    user_id: str = Field(..., description="Owner user ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True
