"""Expense data models with strict monetary validation in PKR and integer Paisa."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any, List, Optional
from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.currency import pkr_to_paisa, paisa_to_pkr_float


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
    price: float = Field(..., ge=0, description="Price in PKR")
    price_paisa: Optional[int] = Field(default=None, ge=0, description="Price in integer Paisa (1 PKR = 100 Paisa)")

    @model_validator(mode="after")
    def compute_paisa(self) -> "ExpenseItem":
        if self.price is not None:
            self.price_paisa = pkr_to_paisa(self.price, allow_zero=True)
            self.price = paisa_to_pkr_float(self.price_paisa)
        elif self.price_paisa is not None:
            self.price = paisa_to_pkr_float(self.price_paisa)
        return self


class ExpenseBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200, description="Expense title or description")
    amount: float = Field(..., gt=0, description="Expense amount in PKR")
    amount_paisa: Optional[int] = Field(default=None, gt=0, description="Expense amount in integer Paisa")
    currency: str = Field(default="PKR", description="Currency ISO code")
    category: ExpenseCategory = Field(default=ExpenseCategory.OTHER)
    merchant: Optional[str] = Field(default=None, max_length=150, description="Merchant, shop, or vendor name")
    payment_method: PaymentMethod = Field(default=PaymentMethod.CASH)
    expense_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc), description="Date expense occurred")
    source: ExpenseSource = Field(default=ExpenseSource.MANUAL)
    upload_id: Optional[str] = Field(default=None, description="Optional reference to originating receipt upload")
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("category", mode="before")
    @classmethod
    def normalize_expense_category(cls, v: Any) -> Any:
        if isinstance(v, str):
            from app.core.categories import normalize_category
            return normalize_category(v)
        return v

    @field_validator("currency")
    @classmethod
    def validate_currency(cls, v: str) -> str:
        return v.strip().upper()

    @model_validator(mode="after")
    def sync_amount_and_paisa(self) -> "ExpenseBase":
        if self.amount is not None:
            self.amount_paisa = pkr_to_paisa(self.amount, allow_zero=False)
            self.amount = paisa_to_pkr_float(self.amount_paisa)
        elif self.amount_paisa is not None:
            self.amount = paisa_to_pkr_float(self.amount_paisa)
        return self


class ExpenseCreate(ExpenseBase):
    user_id: str = Field(..., min_length=1, description="Owner user ID")
    items: List[ExpenseItem] = Field(default_factory=list, description="Optional itemized line items")


class ExpenseUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    amount: Optional[float] = Field(default=None, gt=0)
    amount_paisa: Optional[int] = Field(default=None, gt=0)
    category: Optional[ExpenseCategory] = None
    merchant: Optional[str] = None
    payment_method: Optional[PaymentMethod] = None
    expense_date: Optional[datetime] = None
    source: Optional[ExpenseSource] = None
    notes: Optional[str] = None
    items: Optional[List[ExpenseItem]] = None

    @model_validator(mode="after")
    def sync_update_amount(self) -> "ExpenseUpdate":
        if self.amount is not None:
            self.amount_paisa = pkr_to_paisa(self.amount, allow_zero=False)
            self.amount = paisa_to_pkr_float(self.amount_paisa)
        elif self.amount_paisa is not None:
            self.amount = paisa_to_pkr_float(self.amount_paisa)
        return self


class Expense(ExpenseBase):
    expense_id: str = Field(..., description="Unique Expense document ID")
    user_id: str = Field(..., description="Owner user ID")
    items: List[ExpenseItem] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Config:
        from_attributes = True


# Helper schemas kept for backwards compatibility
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
