"""Grocery items and grocery tracking data models."""

from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator


class GroceryItemBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150, description="Item name (e.g. Atta, Basmati Rice, Cooking Oil)")
    quantity: float = Field(default=1.0, gt=0, description="Quantity purchased or planned")
    unit: str = Field(default="kg", max_length=30, description="Unit of measurement (kg, g, litre, packet, dozen)")
    price: float = Field(..., ge=0, description="Total price paid or estimated in PKR")
    currency: str = Field(default="PKR", description="Currency ISO code")
    purchase_date: datetime = Field(default_factory=datetime.utcnow)

    @field_validator("price", mode="after")
    @classmethod
    def round_price(cls, v: float) -> float:
        if v < 0:
            raise ValueError("Price cannot be negative")
        return round(float(v), 2)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()


class GroceryItemCreate(GroceryItemBase):
    user_id: str = Field(..., min_length=1, description="Owner user ID")


class GroceryItemUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    quantity: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = None
    price: Optional[float] = Field(default=None, ge=0)
    purchase_date: Optional[datetime] = None

    @field_validator("price", mode="after")
    @classmethod
    def round_update_price(cls, v: Optional[float]) -> Optional[float]:
        if v is not None:
            if v < 0:
                raise ValueError("Price cannot be negative")
            return round(float(v), 2)
        return v


class GroceryItem(GroceryItemBase):
    item_id: str = Field(..., description="Unique Grocery item document ID")
    user_id: str = Field(..., description="Owner user ID")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True
