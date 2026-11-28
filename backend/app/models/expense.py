from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime
from enum import Enum

class ExpenseCategory(str, Enum):
    GROCERIES = "Groceries"
    ELECTRICITY = "Electricity"
    GAS = "Gas"
    WATER = "Water"
    TRANSPORT = "Fuel & Transport"
    EDUCATION = "Education"
    HEALTHCARE = "Healthcare"
    MAINTENANCE = "Home Maintenance"
    OTHER = "Other"

class PaymentMethod(str, Enum):
    CASH = "Cash"
    JAZZCASH = "JazzCash"
    EASYPAISA = "Easypaisa"
    BANK_TRANSFER = "Bank Transfer"
    CREDIT_DEBIT_CARD = "Card"
    OTHER = "Other"

class ExpenseItem(BaseModel):
    name: str = Field(..., description="Item name in English or Urdu/Roman Urdu")
    quantity: Optional[float] = Field(default=1.0, description="Quantity purchased")
    unit: Optional[str] = Field(default="item", description="Unit of measurement (kg, litre, packet, etc.)")
    unit_price: Optional[float] = Field(default=None, description="Price per unit in PKR")
    total_price: float = Field(..., description="Total price for this item in PKR")

class ExpenseCreate(BaseModel):
    title: str = Field(..., description="Short title of the expense")
    amount: float = Field(..., description="Total expense amount in PKR")
    category: ExpenseCategory = Field(default=ExpenseCategory.OTHER)
    payment_method: PaymentMethod = Field(default=PaymentMethod.CASH)
    date: datetime = Field(default_factory=datetime.utcnow)
    merchant: Optional[str] = Field(default=None, description="Store or vendor name")
    items: List[ExpenseItem] = Field(default_factory=list)
    notes: Optional[str] = None
    source: str = Field(default="manual", description="Source: manual | receipt_scan | utility_bill | voice")
    raw_text: Optional[str] = Field(default=None, description="Original voice transcription or OCR snippet")

class ExpenseResponse(ExpenseCreate):
    id: str
    user_id: str
    created_at: datetime
    updated_at: datetime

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
