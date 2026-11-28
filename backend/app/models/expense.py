"""Expense data models with strict monetary validation."""

from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class ExpenseCategory(str, Enum):
    GROCERIES = "Groceries"
    ELECTRICITY = "Electricity"
    GAS = "Gas"
    WATER = "Water"
    TRANSPORT = "Fuel & Transport"
    EDUCATION = "Education"
    HEALTHCARE = "Healthcare"
    MAINTENANCE = "Home Maintenance"
    ENTERTAINMENT = "Entertainment"
    OTHER = "Other"


class PaymentMethod(str, Enum):
    CASH = "Cash"
    JAZZCASH = "JazzCash"
    EASYPAISA = "Easypaisa"
    BANK_TRANSFER = "Bank Transfer"
    CARD = "Card"
    OTHER = "Other"


class ExpenseSource(str, Enum):
    MANUAL = "manual"
    RECEIPT = "receipt"
    VOICE = "voice"


class ExpenseItem(BaseModel):
    name: str = Field(..., min_length=1, description="Item or breakdown name")
    quantity: float = Field(default=1.0, gt=0, description="Quantity purchased")
    unit: str = Field(default="item", description="Unit of measurement")
    price: float = Field(..., ge=0, description="Total price for this item in PKR")

    @field_validator("price", mode="after")
    @classmethod
    def round_item_price(cls, v: float) -> float:
        return round(float(v), 2)


class ExpenseBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200, description="Expense title or description")
    amount: float = Field(..., gt=0, description="Expense amount in PKR (must be > 0)")
    currency: str = Field(default="PKR", description="Currency ISO code")
    category: ExpenseCategory = Field(default=ExpenseCategory.OTHER)
    merchant: Optional[str] = Field(default=None, max_length=150, description="Merchant, shop, or vendor name")
    payment_method: PaymentMethod = Field(default=PaymentMethod.CASH)
    expense_date: datetime = Field(default_factory=datetime.utcnow, description="Date expense occurred")
    source: ExpenseSource = Field(default=ExpenseSource.MANUAL)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("amount", mode="after")
    @classmethod
    def round_amount(cls, v: float) -> float:
        if v <= 0:
            raise ValueError("Amount must be strictly greater than 0")
        return round(float(v), 2)

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()


class ExpenseCreate(ExpenseBase):
    user_id: str = Field(..., min_length=1, description="Owner user ID")
    items: List[ExpenseItem] = Field(default_factory=list, description="Optional itemized line items")


class ExpenseUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    amount: Optional[float] = Field(default=None, gt=0)
    category: Optional[ExpenseCategory] = None
    merchant: Optional[str] = None
    payment_method: Optional[PaymentMethod] = None
    expense_date: Optional[datetime] = None
    source: Optional[ExpenseSource] = None
    notes: Optional[str] = None
    items: Optional[List[ExpenseItem]] = None

    @field_validator("amount", mode="after")
    @classmethod
    def round_update_amount(cls, v: Optional[float]) -> Optional[float]:
        if v is not None:
            if v <= 0:
                raise ValueError("Amount must be strictly greater than 0")
            return round(float(v), 2)
        return v


class Expense(ExpenseBase):
    expense_id: str = Field(..., description="Unique Expense document ID")
    user_id: str = Field(..., description="Owner user ID")
    items: List[ExpenseItem] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True


# Legacy / Agent helper schemas kept for backwards compatibility
class VoiceExpenseRequest(BaseModel):
    audio_base64: Optional[str] = None
    roman_urdu_text: Optional[str] = Field(default=None, description="Direct text input in Urdu or Roman Urdu")
    user_id: str = "default_user"


class GroceryPlanItem(BaseModel):
    item_name: str
    quantity: str
    estimated_price_pkr: float
    is_essential: bool = True
    priority: int = 1


class GroceryPlanResponse(BaseModel):
    total_budget_pkr: float
    estimated_total_pkr: float
    remaining_budget_pkr: float
    items: List[GroceryPlanItem]
    advice_urdu: str
    advice_english: str
