"""Receipt Extraction Service for KharchaAI (Phase 5B).

Uses a verified Groq vision model to analyze receipt/bill images (JPEG, PNG, WEBP),
extract itemized line items, merchant, totals, and currency without hallucinations,
and executes deterministic financial reconciliation.
"""

import base64
import json
import logging
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional

from groq import APIConnectionError, APIStatusError, Groq, GroqError, RateLimitError

from app.core.config import settings
from app.models.receipt import (
    FinancialValidationResult,
    ReceiptExtractionData,
    ReceiptExtractionResponse,
    ReceiptLineItem,
)
from app.services.storage_service import BaseStorageService, storage_service

logger = logging.getLogger("kharcha.services.receipt_extraction")

RECEIPT_EXTRACTION_SYSTEM_PROMPT = """You are KharchaAI's Receipt & Bill Vision Extractor.
Your job is to read receipt, grocery bill, or utility invoice images and extract structured financial data with strict factual accuracy.

STRICT ACCURACY RULES:
1. Is it a receipt? First examine if the image is actually a receipt, cash memo, or bill.
   - If NOT a receipt/bill (e.g. photo of person, food without receipt, pet, blank page, document with no financial transaction), set "is_receipt": false, describe the reason in "rejection_reason", set "overall_confidence": 0.0, and leave financial fields null.
2. Grounded Extracted Fields:
   - "merchant_name": Store, supermarket, utility company, or vendor name as printed. If unreadable, set null.
   - "receipt_date": Transaction or billing date as printed (e.g., "2026-11-25" or "25/11/2026"). If unreadable, set null.
   - "currency": ONLY if clearly printed on the receipt (e.g. "PKR", "Rs", "Rs.", "USD", "$"). Do NOT guess PKR unless printed. If unstated, set null.
   - "subtotal": Numerical subtotal before tax/discount. If absent or unreadable, set null.
   - "tax": Numerical tax, GST, or VAT amount. If absent, set null.
   - "discount": Numerical discount applied. If absent, set null.
   - "grand_total": Total amount payable or paid. If unreadable, set null.
   - "payment_method": "cash", "credit_card", "debit_card", "easypaisa", "jazzcash", or other only if visible on receipt. If not visible, set null.
   - "notes": Any invoice number, register ID, or relevant notes.
3. Line Items: Extract each purchased line item:
   - "name": Original item name/description as printed. Do NOT translate or invent.
   - "quantity": Number or weight (e.g., 2.0 or 1.5). Set null if unclear.
   - "unit_price": Numerical price per unit. Set null if unclear.
   - "line_total": Numerical total for that line item. Set null if unclear.
   - "confidence": Float score between 0.0 and 1.0 for this item.
4. Confidence & Warnings:
   - "overall_confidence": Float between 0.0 (unreadable) and 1.0 (perfect clarity).
   - "warnings": List of strings if the receipt is blurry, partially cropped, crumpled, or values are ambiguous.
5. NEVER invent, estimate, or hallucinate numbers or missing fields. If a field cannot be seen clearly, output null.

Return your analysis strictly as a JSON object matching this structure:
{
  "is_receipt": true,
  "rejection_reason": null,
  "merchant_name": "...",
  "receipt_date": "...",
  "currency": "...",
  "subtotal": 123.45,
  "tax": 10.0,
  "discount": 5.0,
  "grand_total": 128.45,
  "line_items": [
    {"name": "...", "quantity": 1.0, "unit_price": 100.0, "line_total": 100.0, "confidence": 0.95}
  ],
  "payment_method": "cash",
  "notes": "...",
  "overall_confidence": 0.9,
  "warnings": []
}
"""


def _to_decimal(val: Optional[float]) -> Optional[Decimal]:
    """Safely convert a float or string to Decimal, returning None on failure."""
    if val is None:
        return None
    try:
        return Decimal(str(val))
    except (InvalidOperation, ValueError, TypeError):
        return None


def validate_financials(data: ReceiptExtractionData) -> FinancialValidationResult:
    """Perform deterministic mathematical reconciliation on extracted figures.
    
    Checks:
    1. Line items sum vs reported subtotal / grand total.
    2. Subtotal + tax - discount vs grand total.
    3. Individual line item quantity * unit_price vs line_total.
    
    Zero modification: NEVER changes extracted numbers to force a match.
    """
    if not data.is_receipt:
        return FinancialValidationResult(
            is_valid=True,
            warnings=["Image was determined not to be a financial receipt; financial reconciliation skipped."],
        )

    warnings: List[str] = []
    is_valid = True

    # 1. Sum up line items if present
    calculated_items_total: Optional[Decimal] = None
    items_with_total = [item for item in data.line_items if item.line_total is not None]
    if items_with_total:
        calculated_items_total = sum(
            Decimal(str(item.line_total))
            for item in items_with_total
            if _to_decimal(item.line_total) is not None
        )

    # Check individual line item arithmetic: quantity * unit_price == line_total
    for item in data.line_items:
        q_dec = _to_decimal(item.quantity)
        p_dec = _to_decimal(item.unit_price)
        t_dec = _to_decimal(item.line_total)
        if q_dec is not None and p_dec is not None and t_dec is not None:
            expected_line = q_dec * p_dec
            if abs(expected_line - t_dec) > Decimal("0.05"):
                is_valid = False
                warnings.append(
                    f"Line item '{item.name}' arithmetic mismatch: "
                    f"quantity ({q_dec}) * unit price ({p_dec}) = {expected_line}, "
                    f"but reported line total is {t_dec}."
                )

    subtotal_dec = _to_decimal(data.subtotal)
    tax_dec = _to_decimal(data.tax) or Decimal("0")
    discount_dec = _to_decimal(data.discount) or Decimal("0")
    grand_total_dec = _to_decimal(data.grand_total)

    # 2. Check line items sum vs subtotal
    if calculated_items_total is not None and subtotal_dec is not None:
        if abs(calculated_items_total - subtotal_dec) > Decimal("0.05"):
            is_valid = False
            warnings.append(
                f"Sum of itemized line totals ({calculated_items_total}) does not match "
                f"reported subtotal ({subtotal_dec})."
            )

    # 3. Check subtotal + tax - discount vs grand total
    expected_grand_total: Optional[Decimal] = None
    discrepancy: Optional[Decimal] = None

    if subtotal_dec is not None:
        expected_grand_total = subtotal_dec + tax_dec - discount_dec
        if grand_total_dec is not None:
            discrepancy = abs(expected_grand_total - grand_total_dec)
            if discrepancy > Decimal("0.05"):
                is_valid = False
                warnings.append(
                    f"Reconciliation mismatch: subtotal ({subtotal_dec}) + tax ({tax_dec}) - "
                    f"discount ({discount_dec}) = {expected_grand_total}, but reported grand total is {grand_total_dec} "
                    f"(discrepancy: {discrepancy})."
                )
    elif calculated_items_total is not None and grand_total_dec is not None:
        # If no explicit subtotal, compare line items sum + tax - discount with grand total
        expected_grand_total = calculated_items_total + tax_dec - discount_dec
        discrepancy = abs(expected_grand_total - grand_total_dec)
        if discrepancy > Decimal("0.05"):
            is_valid = False
            warnings.append(
                f"Line items total ({calculated_items_total}) + tax ({tax_dec}) - discount ({discount_dec}) "
                f"= {expected_grand_total}, but reported grand total is {grand_total_dec} "
                f"(discrepancy: {discrepancy})."
            )

    return FinancialValidationResult(
        is_valid=is_valid,
        calculated_items_total=float(calculated_items_total) if calculated_items_total is not None else None,
        expected_grand_total=float(expected_grand_total) if expected_grand_total is not None else None,
        reported_grand_total=float(grand_total_dec) if grand_total_dec is not None else None,
        discrepancy=float(discrepancy) if discrepancy is not None else None,
        warnings=warnings,
    )


class ReceiptExtractionService:
    """Service that coordinates vision-based receipt parsing and financial checks."""

    def __init__(
        self,
        groq_client: Optional[Groq] = None,
        storage: Optional[BaseStorageService] = None,
    ):
        self._groq_client = groq_client
        self.storage = storage or storage_service

    @property
    def groq_client(self) -> Groq:
        """Lazily initialize the Groq client if not provided via dependency injection."""
        if self._groq_client is None:
            if not settings.GROQ_API_KEY:
                raise ValueError("GROQ_API_KEY is not configured in environment or settings.")
            self._groq_client = Groq(api_key=settings.GROQ_API_KEY)
        return self._groq_client

    async def extract_receipt_from_upload(
        self,
        upload_id: str,
        user_id: str,
    ) -> ReceiptExtractionResponse:
        """Retrieve an uploaded receipt for the authenticated user and extract data.
        
        Args:
            upload_id: The UUID of the uploaded receipt.
            user_id: The authenticated user's ID.
            
        Returns:
            ReceiptExtractionResponse containing extracted data and reconciliation findings.
            
        Raises:
            FileNotFoundError: If upload_id does not exist in user's scoped storage.
            ValueError: If file is unsupported (e.g. PDF).
            RateLimitError: If Groq rate limits are exceeded.
            APIConnectionError: If Groq is unreachable.
            GroqError: For general Groq API errors.
        """
        # 1. Fetch file strictly from authenticated user's scoped directory
        file_info = self.storage.get_file_by_upload_id(upload_id=upload_id, user_id=user_id)
        if not file_info:
            logger.warning(
                "Receipt upload_id '%s' not found for user '%s' (or unauthorized)",
                upload_id,
                user_id,
            )
            raise FileNotFoundError(f"Receipt file '{upload_id}' not found or unauthorized access.")

        file_bytes = file_info["file_bytes"]
        content_type = file_info["content_type"]
        storage_ref = file_info["storage_ref"]

        # 2. Check content type: Reject PDFs in this phase
        if content_type == "application/pdf" or file_info["filename"].lower().endswith(".pdf"):
            raise ValueError(
                "PDF receipt extraction is not supported in this phase. "
                "Please upload a JPEG, PNG, or WEBP image."
            )

        # 3. Call the verified Groq vision model
        extracted_data = await self.extract_from_image_bytes(
            file_bytes=file_bytes,
            content_type=content_type,
        )

        # 4. Perform deterministic financial validation
        validation_result = validate_financials(extracted_data)

        # 5. Format outcome message
        if not extracted_data.is_receipt:
            status_str = "not_a_receipt"
            message = (
                f"Image analyzed but determined not to be a receipt or bill. "
                f"Reason: {extracted_data.rejection_reason or 'No financial data detected.'}"
            )
        elif extracted_data.overall_confidence < 0.3:
            status_str = "low_confidence"
            message = "Receipt image appears blurry or low quality; extracted information may be incomplete."
        elif not validation_result.is_valid:
            status_str = "reconciliation_warning"
            message = "Receipt data extracted successfully, but some mathematical totals do not reconcile."
        else:
            status_str = "success"
            message = "Receipt data extracted and mathematically validated successfully."

        return ReceiptExtractionResponse(
            status=status_str,
            upload_id=upload_id,
            storage_ref=storage_ref,
            model_used=settings.GROQ_VISION_MODEL,
            extracted_data=extracted_data,
            financial_validation=validation_result,
            message=message,
        )

    async def extract_from_image_bytes(
        self,
        file_bytes: bytes,
        content_type: str,
    ) -> ReceiptExtractionData:
        """Send base64-encoded image to Groq Vision model and parse structured JSON.
        
        Args:
            file_bytes: Raw binary image bytes.
            content_type: Validated MIME type (image/jpeg, image/png, image/webp).
            
        Returns:
            Validated ReceiptExtractionData instance.
        """
        # Encode image to base64 data URI
        b64_img = base64.b64encode(file_bytes).decode("utf-8")
        data_url = f"data:{content_type};base64,{b64_img}"

        client = self.groq_client
        model = settings.GROQ_VISION_MODEL

        logger.info("Submitting receipt image to Groq vision model '%s'", model)

        try:
            response = client.chat.completions.create(
                model=model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": RECEIPT_EXTRACTION_SYSTEM_PROMPT},
                            {"type": "image_url", "image_url": {"url": data_url}},
                        ],
                    }
                ],
                response_format={"type": "json_object"},
                temperature=0.1,  # Low temperature for strict factual adherence
                max_completion_tokens=1500,
            )

            raw_content = response.choices[0].message.content or "{}"
            logger.debug("Raw Groq vision extraction output: %s", raw_content)

            parsed_json = json.loads(raw_content)
            return self._clean_and_parse_extracted_data(parsed_json)

        except (RateLimitError, APIConnectionError, APIStatusError):
            # Re-raise known Groq SDK operational exceptions for API layer handling
            raise
        except json.JSONDecodeError as exc:
            logger.error("Failed to decode JSON from Groq vision response: %s", exc)
            return ReceiptExtractionData(
                is_receipt=True,
                overall_confidence=0.1,
                warnings=[f"Model returned invalid JSON format: {str(exc)}"],
            )
        except Exception as exc:
            logger.error("Unexpected error during receipt vision extraction: %s", exc, exc_info=True)
            raise GroqError(f"Receipt extraction failed: {str(exc)}") from exc

    def _clean_and_parse_extracted_data(self, raw_data: Dict[str, Any]) -> ReceiptExtractionData:
        """Validate and sanitize raw dictionary returned by the model."""
        # Clean line items
        raw_items = raw_data.get("line_items") or []
        cleaned_items: List[ReceiptLineItem] = []
        if isinstance(raw_items, list):
            for it in raw_items:
                if isinstance(it, dict) and it.get("name"):
                    try:
                        cleaned_items.append(
                            ReceiptLineItem(
                                name=str(it.get("name", "")).strip(),
                                quantity=float(it["quantity"]) if it.get("quantity") is not None else None,
                                unit_price=float(it["unit_price"]) if it.get("unit_price") is not None else None,
                                line_total=float(it["line_total"]) if it.get("line_total") is not None else None,
                                confidence=float(it["confidence"]) if it.get("confidence") is not None else None,
                            )
                        )
                    except (ValueError, TypeError):
                        continue

        # Extract floats safely
        def safe_float(k: str) -> Optional[float]:
            v = raw_data.get(k)
            if v is None:
                return None
            try:
                return float(v)
            except (ValueError, TypeError):
                return None

        # Clean warnings
        warnings = raw_data.get("warnings") or []
        if not isinstance(warnings, list):
            warnings = [str(warnings)]
        else:
            warnings = [str(w) for w in warnings if w]

        is_receipt = bool(raw_data.get("is_receipt", True))
        rejection_reason = raw_data.get("rejection_reason")
        if not is_receipt and not rejection_reason:
            rejection_reason = "Image does not appear to be a receipt or bill."

        conf = safe_float("overall_confidence")
        if conf is None:
            conf = 0.8 if is_receipt else 0.0
        conf = max(0.0, min(1.0, conf))

        # Currency handling: keep only if explicit string
        currency_raw = raw_data.get("currency")
        currency = str(currency_raw).strip() if currency_raw else None

        return ReceiptExtractionData(
            is_receipt=is_receipt,
            rejection_reason=rejection_reason,
            merchant_name=raw_data.get("merchant_name"),
            receipt_date=raw_data.get("receipt_date"),
            currency=currency,
            subtotal=safe_float("subtotal"),
            tax=safe_float("tax"),
            discount=safe_float("discount"),
            grand_total=safe_float("grand_total"),
            line_items=cleaned_items,
            payment_method=raw_data.get("payment_method"),
            notes=raw_data.get("notes"),
            overall_confidence=conf,
            warnings=warnings,
        )


# Global singleton instance
receipt_extraction_service = ReceiptExtractionService()
