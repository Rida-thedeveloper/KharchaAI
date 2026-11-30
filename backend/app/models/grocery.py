"""Grocery items data models with integer Paisa validation."""

from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.currency import pkr_to_paisa, paisa_to_pkr_float


class GroceryItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150, description="Item name (e.g. Atta, Basmati Rice, Cooking Oil)")
    urdu_name: Optional[str] = Field(default=None, description="Urdu name")
    quantity: float = Field(default=1.0, gt=0, description="Quantity purchased or planned")
    unit: str = Field(default="kg", max_length=30, description="Unit of measurement (kg, g, litre, packet, dozen)")
    price: float = Field(..., ge=0, description="Price in PKR")
    price_paisa: Optional[int] = Field(default=None, ge=0, description="Price in integer Paisa (1 PKR = 100 Paisa)")
    currency: str = Field(default="PKR", description="Currency ISO code")
    purchase_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    category: str = Field(default="Pantry", description="Grocery category (Pantry, Dairy, Fresh, Spices, Household)")
    is_essential: bool = Field(default=True, description="Whether essential")
    checked: bool = Field(default=False, description="Whether marked as purchased")

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()

    @model_validator(mode="after")
    def sync_price_and_paisa(self) -> "GroceryItemBase":
        if self.price is not None:
            self.price_paisa = pkr_to_paisa(self.price, allow_zero=True)
            self.price = paisa_to_pkr_float(self.price_paisa)
        elif self.price_paisa is not None:
            self.price = paisa_to_pkr_float(self.price_paisa)
        return self


class GroceryItemCreate(GroceryItemBase):
    user_id: Optional[str] = Field(default=None, description="Owner user ID")


class GroceryItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    urdu_name: Optional[str] = None
    quantity: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = None
    price: Optional[float] = Field(default=None, ge=0)
    price_paisa: Optional[int] = Field(default=None, ge=0)
    purchase_date: Optional[datetime] = None
    category: Optional[str] = None
    is_essential: Optional[bool] = None
    checked: Optional[bool] = None

    @model_validator(mode="after")
    def sync_update_price(self) -> "GroceryItemUpdate":
        if self.price is not None:
            self.price_paisa = pkr_to_paisa(self.price, allow_zero=True)
            self.price = paisa_to_pkr_float(self.price_paisa)
        elif self.price_paisa is not None:
            self.price = paisa_to_pkr_float(self.price_paisa)
        return self


class GroceryItem(GroceryItemBase):
    item_id: str = Field(..., description="Unique Grocery item document ID")
    user_id: str = Field(..., description="Owner user ID")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Config:
        from_attributes = True
