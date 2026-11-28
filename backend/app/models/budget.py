"""Monthly household budget data models with integer Paisa validation."""

from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.currency import pkr_to_paisa, paisa_to_pkr_float


class BudgetBase(BaseModel):
    category: str = Field(..., min_length=1, max_length=100, description="Expense category for this budget")
    monthly_limit: float = Field(..., gt=0, description="Monthly spending limit in PKR")
    monthly_limit_paisa: Optional[int] = Field(default=None, gt=0, description="Monthly spending limit in integer Paisa")
    currency: str = Field(default="PKR", description="Currency ISO code")
    month: int = Field(..., ge=1, le=12, description="Calendar month (1-12)")
    year: int = Field(..., ge=2020, le=2100, description="Calendar year")

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()

    @model_validator(mode="after")
    def sync_limit_and_paisa(self) -> "BudgetBase":
        if self.monthly_limit is not None:
            self.monthly_limit_paisa = pkr_to_paisa(self.monthly_limit, allow_zero=False)
            self.monthly_limit = paisa_to_pkr_float(self.monthly_limit_paisa)
        elif self.monthly_limit_paisa is not None:
            self.monthly_limit = paisa_to_pkr_float(self.monthly_limit_paisa)
        return self


class BudgetCreate(BudgetBase):
    user_id: str = Field(..., min_length=1, description="Owner user ID")


class BudgetUpdate(BaseModel):
    monthly_limit: Optional[float] = Field(default=None, gt=0)
    monthly_limit_paisa: Optional[int] = Field(default=None, gt=0)
    category: Optional[str] = None

    @model_validator(mode="after")
    def sync_update_limit(self) -> "BudgetUpdate":
        if self.monthly_limit is not None:
            self.monthly_limit_paisa = pkr_to_paisa(self.monthly_limit, allow_zero=False)
            self.monthly_limit = paisa_to_pkr_float(self.monthly_limit_paisa)
        elif self.monthly_limit_paisa is not None:
            self.monthly_limit = paisa_to_pkr_float(self.monthly_limit_paisa)
        return self


class Budget(BudgetBase):
    budget_id: str = Field(..., description="Unique Budget document ID")
    user_id: str = Field(..., description="Owner user ID")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Config:
        from_attributes = True
