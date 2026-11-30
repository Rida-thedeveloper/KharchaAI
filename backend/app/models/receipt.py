"""Receipt and Bill Data Models for KharchaAI (Phase 5B).

Defines structured Pydantic schemas for AI-powered vision extraction,
individual line items, confidence scores, and deterministic financial validation.
"""

from typing import List, Optional
from pydantic import BaseModel, Field


class ReceiptLineItem(BaseModel):
    """An individual purchased item or line entry on a receipt."""

    name: str = Field(..., description="Item or service name/description as printed.")
    quantity: Optional[float] = Field(default=None, description="Purchased quantity or weight, if visible.")
    unit_price: Optional[float] = Field(default=None, description="Price per unit, if visible.")
    line_total: Optional[float] = Field(default=None, description="Total amount for this line item, if visible.")
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0, description="Extraction confidence between 0.0 and 1.0.")


class FinancialValidationResult(BaseModel):
    """Deterministic financial reconciliation checking mathematical consistency."""

    is_valid: bool = Field(default=True, description="True if calculations reconcile within tolerance.")
    calculated_items_total: Optional[float] = Field(default=None, description="Sum of individual line item totals.")
    expected_grand_total: Optional[float] = Field(default=None, description="Reconciled subtotal + tax - discount.")
    reported_grand_total: Optional[float] = Field(default=None, description="Grand total reported on the receipt.")
    discrepancy: Optional[float] = Field(default=None, description="Absolute difference between expected and reported totals.")
    warnings: List[str] = Field(default_factory=list, description="Non-fatal mathematical discrepancy alerts.")


class ReceiptExtractionData(BaseModel):
    """Raw and structured financial fields extracted from a receipt image."""

    is_receipt: bool = Field(default=True, description="Whether the uploaded image is genuinely a receipt or bill.")
    rejection_reason: Optional[str] = Field(default=None, description="Reason if image is determined not to be a receipt.")
    category: Optional[str] = Field(default="Groceries", description="Detected expense category (e.g. Groceries, Electricity, Fuel & Transport, etc.).")
    merchant_name: Optional[str] = Field(default=None, description="Store, shop, vendor, or biller name.")
    receipt_date: Optional[str] = Field(default=None, description="Transaction date as printed or in ISO format.")
    currency: Optional[str] = Field(default=None, description="Currency symbol/code explicitly printed (e.g. PKR, Rs, USD).")
    subtotal: Optional[float] = Field(default=None, description="Subtotal before taxes/discounts, if visible.")
    tax: Optional[float] = Field(default=None, description="Sales tax, GST, or VAT, if visible.")
    discount: Optional[float] = Field(default=None, description="Discount amount applied, if visible.")
    grand_total: Optional[float] = Field(default=None, description="Total amount paid or payable.")
    line_items: List[ReceiptLineItem] = Field(default_factory=list, description="List of itemized goods/services.")
    payment_method: Optional[str] = Field(default=None, description="Payment method (cash, card, Easypaisa, JazzCash, etc.) if visible.")
    notes: Optional[str] = Field(default=None, description="Additional detected notes, invoice numbers, or details.")
    overall_confidence: float = Field(default=1.0, ge=0.0, le=1.0, description="Overall extraction confidence score (0.0 to 1.0).")
    warnings: List[str] = Field(default_factory=list, description="Warnings for blurriness, missing values, or ambiguities.")


class ReceiptExtractionResponse(BaseModel):
    """Complete API response for receipt extraction."""

    status: str = Field(default="success", description="Status code string: 'success', 'unreadable', 'not_a_receipt'.")
    upload_id: str = Field(..., description="The upload identifier processed.")
    storage_ref: str = Field(..., description="Safe user-scoped storage reference.")
    model_used: str = Field(..., description="The vision model used for extraction.")
    extracted_data: ReceiptExtractionData = Field(..., description="Extracted receipt information.")
    financial_validation: FinancialValidationResult = Field(..., description="Mathematical reconciliation result.")
    message: str = Field(..., description="Human-readable summary of the extraction outcome.")


class ReceiptConfirmationItem(BaseModel):
    """An individual user-reviewed line item for expense saving."""

    name: str = Field(..., min_length=1, max_length=200, description="Item or service name/description")
    quantity: float = Field(default=1.0, gt=0, description="Purchased quantity or weight")
    unit: str = Field(default="item", max_length=50, description="Unit of measurement")
    unit_price: float = Field(..., ge=0, description="Price per unit in PKR")
    line_total: float = Field(..., ge=0, description="Total line item amount in PKR")


class ReceiptConfirmationRequest(BaseModel):
    """Payload for confirming a reviewed receipt and persisting an atomic Expense."""

    merchant_name: str = Field(..., min_length=1, max_length=150, description="Merchant, shop, or vendor name")
    receipt_date: Optional[str] = Field(default=None, description="Transaction date (ISO-8601 or YYYY-MM-DD)")
    category: Optional[str] = Field(default="Groceries", description="Expense category (e.g. Groceries)")
    payment_method: Optional[str] = Field(default="Cash", description="Payment method (Cash, Card, JazzCash, Easypaisa)")
    subtotal: Optional[float] = Field(default=None, ge=0, description="Subtotal before taxes/discounts in PKR")
    tax: Optional[float] = Field(default=0.0, ge=0, description="Tax amount in PKR")
    discount: Optional[float] = Field(default=0.0, ge=0, description="Discount amount in PKR")
    grand_total: float = Field(..., gt=0, description="Confirmed grand total in PKR")
    items: List[ReceiptConfirmationItem] = Field(..., min_length=1, description="List of confirmed line items")
    notes: Optional[str] = Field(default=None, max_length=1000, description="Additional notes or metadata")


class ReceiptConfirmationResponse(BaseModel):
    """Response returned upon successful atomic receipt confirmation and expense creation."""

    upload_id: str = Field(..., description="The confirmed receipt upload ID")
    expense_id: str = Field(..., description="Created Firestore Expense document ID")
    status: str = Field(default="confirmed", description="Confirmation status: 'confirmed'")
    amount: float = Field(..., description="Recorded expense amount in PKR")
    amount_paisa: int = Field(..., description="Recorded expense amount in integer paisa")
    items_count: int = Field(..., description="Number of saved line items")
    category: str = Field(..., description="Assigned expense category")
    merchant: Optional[str] = Field(default=None, description="Confirmed merchant name")
    created_at: str = Field(..., description="UTC ISO-8601 creation timestamp")
    message: str = Field(..., description="Human-readable status message")
