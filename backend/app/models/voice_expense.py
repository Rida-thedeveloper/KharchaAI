"""Contracts for authenticated spoken-expense parsing."""

from typing import List, Optional

from pydantic import BaseModel, Field

from app.models.expense import ExpenseCategory


class VoiceExpenseItem(BaseModel):
    """A single parsed expense item from a voice/text transcript."""
    title: Optional[str] = None
    amount: Optional[float] = Field(default=None, gt=0)
    category: ExpenseCategory = ExpenseCategory.OTHER
    merchant: Optional[str] = None
    confidence: float = Field(default=0, ge=0, le=1)


class VoiceExpenseResponse(BaseModel):
    """Response for a parsed voice/text expense — may contain multiple items."""
    transcript: str
    # Legacy single-expense fields (populated from first item for backwards compatibility)
    title: Optional[str] = None
    amount: Optional[float] = Field(default=None, gt=0)
    category: ExpenseCategory = ExpenseCategory.OTHER
    merchant: Optional[str] = None
    confidence: float = Field(default=0, ge=0, le=1)
    warnings: list[str] = Field(default_factory=list)
    # Multi-expense support: all detected items
    expenses: List[VoiceExpenseItem] = Field(default_factory=list)


class VoiceTextParseRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1000, description="Spoken transcript or Roman Urdu/Urdu/English expense voice note.")

