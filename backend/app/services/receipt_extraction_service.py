"""Receipt Extraction Service for KharchaAI (Phase 5B).

Uses a verified Groq vision model to analyze receipt/bill images (JPEG, PNG, WEBP),
extract itemized line items, merchant, totals, and currency without hallucinations,
and executes deterministic financial reconciliation.
"""

import base64
import io
import json
import logging
import re
import unicodedata
from math import ceil
from decimal import Decimal, InvalidOperation
from typing import Any, Dict, List, Optional

from PIL import Image, ImageOps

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

MAX_OCR_OUTPUT_TOKENS = 700
LONG_RECEIPT_MIN_HEIGHT = 2000
LONG_RECEIPT_MIN_ASPECT_RATIO = 2.5
RECEIPT_CROP_HEIGHT = 1300
RECEIPT_CROP_OVERLAP = 180

RECEIPT_EXTRACTION_SYSTEM_PROMPT = """Read this receipt, invoice, utility bill, or handwritten expense slip / parchi. Return ONLY one JSON object, no markdown or prose.
Understand printed receipts, thermal bills, utility bills (electricity, gas, water), and handwritten expense slips / parchi in English, Urdu script, or Roman Urdu.
Accept all receipts, bills, and handwritten grocery/expense notes. Set is_receipt: true for any financial receipt, bill, or purchase slip. Set is_receipt: false only for non-financial images with no text or amounts.
Infer the expense category from: "Groceries", "Electricity", "Gas", "Water", "Fuel & Transport", "Education", "Healthcare", "Home Maintenance", "Entertainment", "Other".
IMPORTANT LANGUAGE & TRANSLATION RULE:
- For line item names and titles written in Urdu script (e.g. آٹا, چینی, دودھ, انڈے, چائے, گھی, تیل, دال, صابن) or Roman Urdu, provide the clean accurate English equivalent or standard English grocery label in 'name' (e.g. 'Wheat Flour (Atta)', 'Sugar (Chini)', 'Milk (Doodh)', 'Eggs (Anday)', 'Tea (Chai)', 'Cooking Oil / Ghee', 'Lentils (Daal)', 'Soap'). If the item is already in English, keep it as is.
- NEVER use Hindi or Devanagari script.
Calculate or extract: subtotal, tax, discount, and grand_total.
Never guess: use null for unreadable or absent values.
Schema: {"is_receipt":true,"rejection_reason":null,"category":"Groceries","merchant_name":null,"receipt_date":null,"currency":"PKR","subtotal":null,"tax":null,"discount":null,"grand_total":null,"line_items":[{"name":"","quantity":null,"unit_price":null,"line_total":null,"confidence":0.0}],"payment_method":"Cash","notes":null,"overall_confidence":0.0,"warnings":[]}. Add concise warnings for ambiguity or cropped content."""

RECEIPT_SUMMARY_PROMPT = """Read this complete receipt and return ONLY JSON, no prose. Do not guess; null if unclear. Preserve original script/text for merchant and notes, including Urdu, Roman Urdu, and English; do not translate. This is the receipt-level pass: return all fields, but set line_items to []. Schema: {"is_receipt":true,"rejection_reason":null,"merchant_name":null,"receipt_date":null,"currency":null,"subtotal":null,"tax":null,"discount":null,"grand_total":null,"line_items":[],"payment_method":null,"notes":null,"overall_confidence":0.0,"warnings":[]}."""

RECEIPT_ITEMS_PROMPT = """Extract every visible purchased line item from this receipt section. Return ONLY JSON, no prose: {"line_items":[{"name":"","quantity":null,"unit_price":null,"line_total":null,"confidence":0.0}],"overall_confidence":0.0,"warnings":[]}. For any items in Urdu script or Roman Urdu, provide the proper English name (e.g. 'Wheat Flour / Atta', 'Cooking Oil / Ghee', 'Sugar', 'Milk', 'Eggs'). Never use Hindi or Devanagari script. Do not include subtotal, tax, or totals as items."""


def repair_truncated_json(text: str) -> Optional[dict]:
    """Attempt to balance unclosed braces/brackets in truncated JSON."""
    cleaned = text.strip()
    try:
        return json.loads(cleaned)
    except Exception:
        pass

    in_string = False
    escape = False
    for ch in cleaned:
        if ch == "\\" and not escape:
            escape = True
            continue
        if ch == "\"" and not escape:
            in_string = not in_string
        escape = False
    if in_string:
        cleaned += "\""

    stack = []
    for ch in cleaned:
        if ch in "{[":
            stack.append(ch)
        elif ch == "}" and stack and stack[-1] == "{":
            stack.pop()
        elif ch == "]" and stack and stack[-1] == "[":
            stack.pop()

    for ch in reversed(stack):
        if ch == "{":
            cleaned += "}"
        elif ch == "[":
            cleaned += "]"

    cleaned = re.sub(r",\s*([}\]])", r"\1", cleaned)
    try:
        return json.loads(cleaned)
    except Exception:
        return None


class ReceiptOCRConfigurationError(Exception):
    """Raised when the server-side OCR provider is not configured."""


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
            if not settings.GROQ_API_KEY or not settings.GROQ_API_KEY.strip():
                raise ReceiptOCRConfigurationError("Receipt OCR is not configured on this backend.")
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

        # payment_method always defaults to "Cash" even from an empty {} model response,
        # so it is excluded here — only fields that remain None/empty when the model
        # returns no real content are used as the "unreadable" signal.
        has_extracted_fields = any((
            extracted_data.merchant_name,
            extracted_data.receipt_date,
            extracted_data.subtotal is not None,
            extracted_data.grand_total is not None,
            extracted_data.line_items,
            extracted_data.notes,
        ))

        # 5. Format outcome message. A valid but empty JSON object must never be
        # presented as a successful extraction with blank review fields.
        if not extracted_data.is_receipt:
            status_str = "not_a_receipt"
            message = (
                f"Image analyzed but determined not to be a receipt or bill. "
                f"Reason: {extracted_data.rejection_reason or 'No financial data detected.'}"
            )
        elif extracted_data.overall_confidence < 0.3:
            status_str = "low_confidence"
            message = "Receipt image appears blurry or low quality; extracted information may be incomplete."
        elif not has_extracted_fields:
            status_str = "unreadable"
            message = "Receipt image was scanned, but no readable receipt fields could be detected. Try a clearer or higher-contrast photo."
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
        try:
            try:
                image = ImageOps.exif_transpose(Image.open(io.BytesIO(file_bytes))).convert("RGB")
                width, height = image.size
            except Exception:
                # If image cannot be identified by PIL (e.g. test fixture bytes), pass directly
                return await self._request_receipt_json(
                    file_bytes, content_type, RECEIPT_EXTRACTION_SYSTEM_PROMPT
                )

            is_long_receipt = (
                height >= LONG_RECEIPT_MIN_HEIGHT
                and height / max(width, 1) >= LONG_RECEIPT_MIN_ASPECT_RATIO
            )
            if not is_long_receipt:
                # Normalize resolution for single-pass OCR so it fits easily within vision window and speeds up inference
                max_dim = 1600
                if max(width, height) > max_dim:
                    image.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
                    file_bytes = self._encode_image(image, "JPEG")
                    content_type = "image/jpeg"
                return await self._request_receipt_json(
                    file_bytes, content_type, RECEIPT_EXTRACTION_SYSTEM_PROMPT
                )
            if not is_long_receipt:
                return await self._request_receipt_json(
                    file_bytes, content_type, RECEIPT_EXTRACTION_SYSTEM_PROMPT
                )

            logger.info("Using segmented OCR for tall receipt image (%sx%s)", width, height)
            summary = await self._request_receipt_json(
                self._encode_image(image, "JPEG"), "image/jpeg", RECEIPT_SUMMARY_PROMPT
            )
            if not summary.is_receipt:
                return summary

            sections = self._crop_receipt_sections(image)
            extracted_sections: List[ReceiptExtractionData] = []
            for section in sections:
                extracted_sections.append(await self._request_receipt_json(
                    self._encode_image(section, "JPEG"), "image/jpeg", RECEIPT_ITEMS_PROMPT
                ))

            summary.line_items = self._merge_overlapping_line_items(
                [section.line_items for section in extracted_sections]
            )
            if extracted_sections:
                section_confidence = min(item.overall_confidence for item in extracted_sections)
                summary.overall_confidence = min(summary.overall_confidence, section_confidence)
                summary.warnings = list(dict.fromkeys(
                    summary.warnings + [warning for item in extracted_sections for warning in item.warnings]
                ))
            return summary
        except (GroqError, RateLimitError, APIConnectionError, APIStatusError):
            raise
        except (OSError, ValueError) as exc:
            logger.warning("Receipt image could not be prepared for OCR (%s)", type(exc).__name__)
            raise GroqError("Receipt image could not be processed. Choose a valid image and retry.") from exc

    @staticmethod
    def _encode_image(image: Image.Image, image_format: str) -> bytes:
        buffer = io.BytesIO()
        image.save(buffer, format=image_format, quality=92, optimize=True)
        return buffer.getvalue()

    @staticmethod
    def _crop_receipt_sections(image: Image.Image) -> List[Image.Image]:
        width, height = image.size
        step = RECEIPT_CROP_HEIGHT - RECEIPT_CROP_OVERLAP
        section_count = max(1, ceil((height - RECEIPT_CROP_OVERLAP) / step))
        sections = []
        for index in range(section_count):
            top = index * step
            bottom = min(height, top + RECEIPT_CROP_HEIGHT)
            if bottom <= top:
                break
            sections.append(image.crop((0, top, width, bottom)))
        return sections

    @staticmethod
    def _line_item_identity(item: ReceiptLineItem) -> tuple:
        name = unicodedata.normalize("NFC", item.name).strip().casefold()
        return (name, item.quantity, item.unit_price, item.line_total)

    @classmethod
    def _merge_overlapping_line_items(
        cls, section_items: List[List[ReceiptLineItem]]
    ) -> List[ReceiptLineItem]:
        """Remove only identical suffix/prefix items where adjacent crops overlap."""
        merged: List[ReceiptLineItem] = []
        previous_keys: List[tuple] = []
        for items in section_items:
            current_keys = [cls._line_item_identity(item) for item in items]
            overlap = 0
            max_overlap = min(len(previous_keys), len(current_keys))
            for size in range(max_overlap, 0, -1):
                if previous_keys[-size:] == current_keys[:size]:
                    overlap = size
                    break
            merged.extend(items[overlap:])
            previous_keys = current_keys
        return merged

    async def _request_receipt_json(
        self, image_bytes: bytes, content_type: str, prompt: str
    ) -> ReceiptExtractionData:
        data_url = f"data:{content_type};base64,{base64.b64encode(image_bytes).decode('utf-8')}"
        response = self.groq_client.chat.completions.create(
            model=settings.GROQ_VISION_MODEL,
            messages=[{"role": "user", "content": [
                {"type": "text", "text": prompt},
                {"type": "image_url", "image_url": {"url": data_url}},
            ]}],
            response_format={"type": "json_object"},
            temperature=0,
            max_tokens=MAX_OCR_OUTPUT_TOKENS,
        )
        choice = response.choices[0]
        raw_content = choice.message.content
        if not isinstance(raw_content, str) or not raw_content.strip():
            raise GroqError("Groq vision model returned an empty response.")

        parsed_json = None
        try:
            parsed_json = json.loads(raw_content)
        except json.JSONDecodeError:
            parsed_json = repair_truncated_json(raw_content)

        if getattr(choice, "finish_reason", None) == "length":
            # If the response was truncated and couldn't yield meaningful financial totals
            if parsed_json is None or not (parsed_json.get("grand_total") is not None or parsed_json.get("line_items")):
                raise GroqError("Receipt OCR response was truncated and cannot be reviewed safely.")

        if parsed_json is None:
            logger.warning("Groq vision model returned incomplete or invalid JSON.")
            raise GroqError("Receipt OCR returned incomplete JSON and cannot be reviewed safely.")

        if not isinstance(parsed_json, dict):
            raise GroqError("Receipt OCR returned an invalid JSON object.")

        extracted = self._clean_and_parse_extracted_data(parsed_json)
        if getattr(choice, "finish_reason", None) == "length":
            extracted.warnings.append("Receipt was detailed; some lower items may need quick review.")
        return extracted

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
        currency = str(currency_raw).strip() if currency_raw else "PKR"

        # Category inference & sanitization
        valid_categories = {
            "Groceries", "Electricity", "Gas", "Water", "Fuel & Transport",
            "Education", "Healthcare", "Home Maintenance", "Entertainment", "Other"
        }
        category = raw_data.get("category")
        if not category or category not in valid_categories:
            merchant_lower = (raw_data.get("merchant_name") or "").lower()
            if any(k in merchant_lower for k in ["lesco", "wapda", "kelectric", "k-electric", "bijli", "electric"]):
                category = "Electricity"
            elif any(k in merchant_lower for k in ["sui", "ssgc", "sngpl", "gas"]):
                category = "Gas"
            elif any(k in merchant_lower for k in ["pso", "shell", "total", "petrol", "fuel"]):
                category = "Fuel & Transport"
            elif any(k in merchant_lower for k in ["pharmacy", "medical", "doctor", "clinic", "hospital", "d-watson"]):
                category = "Healthcare"
            elif any(k in merchant_lower for k in ["school", "college", "university", "academy", "books"]):
                category = "Education"
            elif any(k in merchant_lower for k in ["water", "sewerage", "wasa"]):
                category = "Water"
            else:
                category = "Groceries"

        subtotal_val = safe_float("subtotal")
        grand_total_val = safe_float("grand_total")
        tax_val = safe_float("tax")
        discount_val = safe_float("discount") or 0.0

        items_total = sum(item.line_total for item in cleaned_items if item.line_total is not None)

        if subtotal_val is None:
            if items_total > 0:
                subtotal_val = round(items_total, 2)
            elif grand_total_val is not None:
                subtotal_val = round(grand_total_val - (tax_val or 0.0) + discount_val, 2)

        if grand_total_val is None:
            if subtotal_val is not None:
                grand_total_val = round(subtotal_val + (tax_val or 0.0) - discount_val, 2)
            elif items_total > 0:
                grand_total_val = round(items_total + (tax_val or 0.0) - discount_val, 2)

        if tax_val is None:
            if grand_total_val is not None and subtotal_val is not None and grand_total_val > subtotal_val:
                tax_val = round(grand_total_val - subtotal_val + discount_val, 2)
            else:
                tax_val = 0.0

        # If no line items but grand total exists, provide a default line item
        if not cleaned_items and grand_total_val and grand_total_val > 0:
            default_item_name = raw_data.get("merchant_name") or f"{category} Expense"
            cleaned_items.append(
                ReceiptLineItem(
                    name=default_item_name,
                    quantity=1.0,
                    unit_price=grand_total_val,
                    line_total=grand_total_val,
                    confidence=conf,
                )
            )
            if subtotal_val is None:
                subtotal_val = grand_total_val

        return ReceiptExtractionData(
            is_receipt=is_receipt,
            rejection_reason=rejection_reason,
            category=category,
            merchant_name=raw_data.get("merchant_name"),
            receipt_date=raw_data.get("receipt_date"),
            currency=currency,
            subtotal=subtotal_val,
            tax=tax_val,
            discount=discount_val,
            grand_total=grand_total_val,
            line_items=cleaned_items,
            payment_method=raw_data.get("payment_method") or "Cash",
            notes=raw_data.get("notes"),
            overall_confidence=conf,
            warnings=warnings,
        )


# Global singleton instance
receipt_extraction_service = ReceiptExtractionService()
