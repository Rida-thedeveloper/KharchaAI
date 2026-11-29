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
