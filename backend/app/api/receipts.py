"""REST API Router for Secure Receipt and Bill Uploads.

Handles authenticated file uploads for receipts and utility bills (JPEG, PNG, WEBP, PDF)
with strict magic-byte signature validation, file size enforcement (10 MB),
and user-isolated local filesystem storage.
"""

import logging
import os
from decimal import Decimal, InvalidOperation
from datetime import datetime, timezone
from typing import Any, Dict, Optional, Tuple
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from groq import APIConnectionError, APIStatusError, GroqError, RateLimitError

from app.api.deps import AuthenticatedUser, get_current_user
from app.core.categories import normalize_category, CATEGORY_NORMALIZATION_MAP
from app.core.currency import pkr_to_paisa, paisa_to_pkr_float
from app.core.config import settings
from app.models.expense import (
    Expense,
    ExpenseCategory,
    ExpenseCreate,
    ExpenseItem,
    ExpenseSource,
    PaymentMethod,
)
from app.models.receipt import (
    ReceiptConfirmationRequest,
    ReceiptConfirmationResponse,
    ReceiptExtractionResponse,
)
from app.repositories.expense_repository import (
    ReceiptAlreadyConfirmedError,
    expense_repo,
)
from app.services.receipt_extraction_service import (
    ReceiptOCRConfigurationError,
    receipt_extraction_service,
)
from app.services.storage_service import storage_service

logger = logging.getLogger("kharcha.receipts")

GROQ_RATE_LIMIT_HEADERS = (
    "retry-after",
    "x-ratelimit-limit-requests",
    "x-ratelimit-remaining-requests",
    "x-ratelimit-reset-requests",
    "x-ratelimit-limit-tokens",
    "x-ratelimit-remaining-tokens",
    "x-ratelimit-reset-tokens",
)


def _safe_rate_limit_headers(provider_response: Any) -> Dict[str, str]:
    """Copy only documented rate-limit metadata from a provider response."""
    provider_headers = getattr(provider_response, "headers", {}) or {}
    forwarded: Dict[str, str] = {}
    for name in GROQ_RATE_LIMIT_HEADERS:
        value = provider_headers.get(name)
        if value is not None:
            forwarded[name] = str(value)
    return forwarded

router = APIRouter(prefix="/receipts", tags=["Receipts & Bills"])

# Supported file signatures (magic bytes) and MIME types
SUPPORTED_FORMATS: Dict[str, Dict[str, Any]] = {
    "jpeg": {
        "extensions": {".jpg", ".jpeg"},
        "mime_type": "image/jpeg",
        "validator": lambda b: len(b) >= 3 and b.startswith(b"\xff\xd8\xff"),
    },
    "png": {
        "extensions": {".png"},
        "mime_type": "image/png",
        "validator": lambda b: len(b) >= 8 and b.startswith(b"\x89PNG\r\n\x1a\n"),
    },
    "webp": {
        "extensions": {".webp"},
        "mime_type": "image/webp",
        "validator": lambda b: len(b) >= 12 and b[:4] == b"RIFF" and b[8:12] == b"WEBP",
    },
    "pdf": {
        "extensions": {".pdf"},
        "mime_type": "application/pdf",
        "validator": lambda b: len(b) >= 5 and b.startswith(b"%PDF-"),
    },
}

ALLOWED_EXTENSIONS = {ext for fmt in SUPPORTED_FORMATS.values() for ext in fmt["extensions"]}


class ReceiptUploadResponse(BaseModel):
    """Metadata response schema for successfully uploaded receipt documents."""

    upload_id: str = Field(..., description="Unique generated identifier for the upload.")
    storage_ref: str = Field(..., description="Safe user-scoped storage reference.")
    original_filename: str = Field(..., description="Sanitized client filename for display purposes.")
    content_type: str = Field(..., description="Cryptographically verified MIME type.")
    file_size_bytes: int = Field(..., ge=1, description="File size in bytes.")
    upload_timestamp: str = Field(..., description="UTC ISO-8601 upload timestamp.")
    status: str = Field(default="uploaded", description="Lifecycle status of the receipt.")
    message: str = Field(default="File uploaded and verified successfully.", description="Status message.")


def _detect_and_validate_format(file_bytes: bytes, filename: str) -> Tuple[str, str]:
    """Validate file extension and file signature (magic bytes).
    
    Returns:
        Tuple of (format_key, validated_mime_type)
    
    Raises:
        HTTPException(400): If extension is unsupported, signature is invalid, or spoofing is detected.
    """
    _, ext = os.path.splitext(filename or "")
    ext = ext.lower().strip()

    if not ext or ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Unsupported file extension '{ext or 'unknown'}'. "
                f"Allowed formats are JPEG, PNG, WEBP, and PDF (.jpg, .jpeg, .png, .webp, .pdf)."
            ),
        )

    # Detect actual format by inspecting magic bytes
    detected_format: Optional[str] = None
    for fmt_key, fmt_spec in SUPPORTED_FORMATS.items():
        if fmt_spec["validator"](file_bytes):
            detected_format = fmt_key
            break

    if detected_format is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Invalid file content signature. The file header does not match any "
                "supported image (JPEG, PNG, WEBP) or document (PDF) format."
            ),
        )

    # Ensure detected signature matches the declared extension (anti-spoofing)
    allowed_for_detected = SUPPORTED_FORMATS[detected_format]["extensions"]
    if ext not in allowed_for_detected:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"MIME/extension mismatch detected. File extension '{ext}' does not "
                f"match the actual binary content signature ({detected_format.upper()})."
            ),
        )

    validated_mime = SUPPORTED_FORMATS[detected_format]["mime_type"]
    return detected_format, validated_mime


@router.post(
    "/upload",
    response_model=ReceiptUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload receipt image or PDF bill",
)
async def upload_receipt(
    file: UploadFile = File(..., description="Receipt image (JPEG, PNG, WEBP) or PDF document (max 10 MB)."),
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ReceiptUploadResponse:
    """Securely upload and validate a receipt image or PDF bill.
    
    Validation Rules:
    1. Requires authentication via Firebase Bearer token (or dev auth in local mode).
    2. Enforces maximum file size of 10 MB.
    3. Rejects 0-byte / empty files.
    4. Validates file extension AND true binary magic bytes (protecting against MIME spoofing).
    5. Stores files in user-isolated storage using a random UUID filename (never client-supplied paths).
    6. Does not persist expenses or Firestore data at this stage.
    """
    original_filename = file.filename or "receipt"
    max_size = settings.MAX_UPLOAD_SIZE_BYTES
    chunk_size = 64 * 1024  # 64 KB streaming chunks
    total_bytes = bytearray()

    # Stream file to validate size bounded in memory
    try:
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            total_bytes.extend(chunk)
            if len(total_bytes) > max_size:
                raise HTTPException(
                    status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                    detail=f"File size exceeds maximum allowed limit of {max_size // (1024 * 1024)} MB.",
                )
    finally:
        await file.close()

    raw_bytes = bytes(total_bytes)

    # 1. Reject empty files
    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty (0 bytes).",
        )

    # 2. Validate file extension and magic bytes
    _, validated_mime = _detect_and_validate_format(raw_bytes, original_filename)

    # 3. Save via storage abstraction (local user-isolated storage)
    try:
        metadata = storage_service.save_file(
            file_bytes=raw_bytes,
            original_filename=original_filename,
            content_type=validated_mime,
            user_id=current_user.user_id,
        )
    except Exception as exc:
        logger.error(f"Failed to persist uploaded receipt for user '{current_user.user_id}': {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to persist receipt file to storage.",
        )

    logger.info(
        f"Receipt uploaded: user_id='{current_user.user_id}' upload_id='{metadata['upload_id']}' "
        f"size={metadata['file_size_bytes']} bytes type='{validated_mime}'"
    )

    return ReceiptUploadResponse(
        upload_id=metadata["upload_id"],
        storage_ref=metadata["storage_ref"],
        original_filename=metadata["original_filename"],
        content_type=metadata["content_type"],
        file_size_bytes=metadata["file_size_bytes"],
        upload_timestamp=metadata["upload_timestamp"],
        status=metadata["status"],
        message="Receipt file uploaded and verified successfully.",
    )


@router.post(
    "/{upload_id}/extract",
    response_model=ReceiptExtractionResponse,
    status_code=status.HTTP_200_OK,
    summary="Extract structured data from an uploaded receipt image",
    description=(
        "Analyzes an existing uploaded receipt image using Groq Vision. "
        "Extracts merchant name, transaction date, line items, and totals without hallucinations, "
        "and runs deterministic mathematical reconciliation. Does not save to Firestore."
    ),
)
async def extract_receipt(
    upload_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ReceiptExtractionResponse:
    """Extract structured financial data from an uploaded receipt image."""
    try:
        return await receipt_extraction_service.extract_receipt_from_upload(
            upload_id=upload_id,
            user_id=current_user.user_id,
        )
    except ReceiptOCRConfigurationError:
        logger.error("Receipt OCR request rejected because the server-side provider key is not configured.")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Receipt OCR is not configured on this backend. Configure GROQ_API_KEY "
                "in the backend environment and restart the service."
            ),
        )
    except FileNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        )
    except RateLimitError as exc:
        # Forward only documented throttling metadata. Never log provider bodies,
        # request details, or credentials from the exception.
        forwarded_headers = _safe_rate_limit_headers(getattr(exc, "response", None))
        logger.warning("Groq rate limit exceeded during receipt extraction (HTTP 429).")
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="AI vision service rate limit reached. Wait before retrying the receipt scan.",
            headers=forwarded_headers,
        )
    except APIConnectionError as exc:
        logger.error("Failed to connect to Groq API during receipt extraction: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach AI vision service. Please try again shortly.",
        )
    except (APIStatusError, GroqError) as exc:
        logger.error("Groq vision API error during receipt extraction: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"AI vision extraction provider error: {str(exc)}",
        )
    except Exception as exc:
        logger.error("Unexpected error during receipt extraction for upload '%s': %s", upload_id, exc, exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred during receipt extraction.",
        )


@router.post(
    "/{upload_id}/confirm",
    response_model=ReceiptConfirmationResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Confirm reviewed receipt data and save expense atomically",
    description=(
        "Accepts user-reviewed and corrected receipt data, strictly validates financial figures and "
        "currency precision server-side, reconciles totals, and creates an Expense record in Firestore "
        "with transactional duplicate prevention."
    ),
)
async def confirm_receipt(
    upload_id: str,
    payload: ReceiptConfirmationRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> ReceiptConfirmationResponse:
    """Confirm a receipt upload and atomically record an Expense document."""
    user_id = current_user.user_id

    # 1. Verify that the upload exists and belongs strictly to the authenticated user
    file_info = storage_service.get_file_by_upload_id(upload_id=upload_id, user_id=user_id)
    if not file_info:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Receipt upload '{upload_id}' not found or unauthorized.",
        )

    # 2. Server-side financial validation
    if not payload.items:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Receipt must contain at least one line item.",
        )

    # Validate integer paisa conversion and arithmetic for each line item
    try:
        grand_total_paisa = pkr_to_paisa(payload.grand_total, allow_zero=False)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid grand total amount: {str(exc)}",
        )

    tax_paisa = 0
    if payload.tax is not None:
        try:
            tax_paisa = pkr_to_paisa(payload.tax, allow_zero=True)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid tax amount: {str(exc)}",
            )

    discount_paisa = 0
    if payload.discount is not None:
        try:
            discount_paisa = pkr_to_paisa(payload.discount, allow_zero=True)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid discount amount: {str(exc)}",
            )

    subtotal_paisa = None
    if payload.subtotal is not None:
        try:
            subtotal_paisa = pkr_to_paisa(payload.subtotal, allow_zero=True)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Invalid subtotal amount: {str(exc)}",
            )

    items_sum_paisa = 0
    expense_items: list[ExpenseItem] = []

    for idx, item in enumerate(payload.items):
        if item.quantity <= 0:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Line item {idx + 1} ('{item.name}') must have a positive quantity (> 0).",
            )
        try:
            u_paisa = pkr_to_paisa(item.unit_price, allow_zero=True)
            l_paisa = pkr_to_paisa(item.line_total, allow_zero=True)
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Line item {idx + 1} ('{item.name}') monetary error: {str(exc)}",
            )

        # Verify item quantity * unit_price == line_total using integer-paisa arithmetic.
        #
        # Rounding rule: quantity may be fractional (e.g. 0.375 kg). We compute
        # quantity × unit_price_paisa in Decimal, then apply ROUND_HALF_UP to the nearest
        # paisa (the standard Pakistani commercial rounding convention). The rounded
        # integer result is compared against the submitted line_total_paisa exactly.
        # This tolerates the single-paisa rounding that arises from fractional quantities
        # while rejecting any larger discrepancy.
        q_dec = Decimal(str(item.quantity))
        calc_line_paisa_exact = q_dec * Decimal(u_paisa)
        from decimal import ROUND_HALF_UP
        calc_line_paisa_rounded = int(calc_line_paisa_exact.quantize(Decimal("1"), rounding=ROUND_HALF_UP))
        if calc_line_paisa_rounded != l_paisa:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Line item '{item.name}' calculation mismatch: "
                    f"quantity ({item.quantity}) × unit price ({item.unit_price} PKR) "
                    f"= {float(calc_line_paisa_exact / 100):.4f} PKR "
                    f"(rounded to {calc_line_paisa_rounded / 100:.2f} PKR / {calc_line_paisa_rounded} paisa), "
                    f"which does not match submitted line total ({item.line_total} PKR / {l_paisa} paisa). "
                    f"Rounding convention: ROUND_HALF_UP to nearest paisa."
                ),
            )

        items_sum_paisa += l_paisa
        expense_items.append(
            ExpenseItem(
                name=item.name.strip(),
                quantity=item.quantity,
                unit=item.unit.strip() if item.unit else "item",
                price=item.line_total,
                price_paisa=l_paisa,
            )
        )

    # Mathematical reconciliation in integer paisa (exact — no tolerance):
    # A. Sum of line-item paisa totals must equal the submitted subtotal exactly.
    #    Line totals are themselves integer-paisa after ROUND_HALF_UP, so their sum
    #    is deterministic and there is no rounding accumulation to tolerate.
    if subtotal_paisa is not None:
        if items_sum_paisa != subtotal_paisa:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Sum of item line totals (PKR {paisa_to_pkr_float(items_sum_paisa):.2f} / {items_sum_paisa} paisa) "
                    f"does not match submitted subtotal (PKR {paisa_to_pkr_float(subtotal_paisa):.2f} / {subtotal_paisa} paisa). "
                    f"All values must be integer paisa with no rounding ambiguity."
                ),
            )
        # B. subtotal + tax - discount must equal grand_total exactly.
        #    Tax and discount are submitted as PKR values with at most 2 decimal places
        #    (enforced by pkr_to_paisa), so all three operands are deterministic integers.
        expected_grand_paisa = subtotal_paisa + tax_paisa - discount_paisa
        if expected_grand_paisa != grand_total_paisa:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Financial reconciliation failed: subtotal ({paisa_to_pkr_float(subtotal_paisa):.2f}) "
                    f"+ tax ({paisa_to_pkr_float(tax_paisa):.2f}) - discount ({paisa_to_pkr_float(discount_paisa):.2f}) "
                    f"= PKR {paisa_to_pkr_float(expected_grand_paisa):.2f} ({expected_grand_paisa} paisa), "
                    f"but reported grand total is PKR {paisa_to_pkr_float(grand_total_paisa):.2f} ({grand_total_paisa} paisa). "
                    f"All amounts must be exact integer paisa."
                ),
            )
    else:
        # If no explicit subtotal, line items sum + tax - discount must match grand_total exactly.
        expected_grand_paisa = items_sum_paisa + tax_paisa - discount_paisa
        if expected_grand_paisa != grand_total_paisa:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Financial reconciliation failed: items total ({paisa_to_pkr_float(items_sum_paisa):.2f}) "
                    f"+ tax ({paisa_to_pkr_float(tax_paisa):.2f}) - discount ({paisa_to_pkr_float(discount_paisa):.2f}) "
                    f"= PKR {paisa_to_pkr_float(expected_grand_paisa):.2f} ({expected_grand_paisa} paisa), "
                    f"but reported grand total is PKR {paisa_to_pkr_float(grand_total_paisa):.2f} ({grand_total_paisa} paisa). "
                    f"All amounts must be exact integer paisa."
                ),
            )

    # 3. Strict category and payment method validation.
    # Case-insensitive normalization is intentionally supported for frontend/mobile convenience:
    # e.g. "groceries", "grocery", "bijli", "petrol" are accepted aliases.
    # However, any value that cannot be resolved to a known ExpenseCategory is rejected
    # with HTTP 422; we do NOT silently fall back to OTHER.
    if payload.category:
        # normalize_category returns OTHER for unknowns; we detect that case explicitly.
        normalized_cat = normalize_category(payload.category)
        # Only accept OTHER if the user explicitly submitted "other" (alias or enum value).
        is_explicit_other = payload.category.strip().lower().replace("_", " ") in (
            "other",
            ExpenseCategory.OTHER.value.lower(),
        )
        if normalized_cat is ExpenseCategory.OTHER and not is_explicit_other:
            valid_values = sorted(
                set(CATEGORY_NORMALIZATION_MAP.keys()) | {c.value for c in ExpenseCategory}
            )
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=(
                    f"Invalid category '{payload.category}'. "
                    f"Accepted values: {valid_values}"
                ),
            )
        category_enum = normalized_cat
    else:
        category_enum = ExpenseCategory.GROCERIES  # schema default

    # Normalize payment method with strict rejection of unknown values.
    # Supported aliases (case-insensitive via title()): Cash, Card, Credit Card,
    # Debit Card, Jazzcash, Easypaisa, Bank Transfer, Other.
    _PM_ALIAS_MAP: Dict[str, PaymentMethod] = {
        "Cash": PaymentMethod.CASH,
        "Card": PaymentMethod.CARD,
        "Credit Card": PaymentMethod.CARD,
        "Debit Card": PaymentMethod.CARD,
        "Jazzcash": PaymentMethod.JAZZCASH,
        "Jazz Cash": PaymentMethod.JAZZCASH,
        "Easypaisa": PaymentMethod.EASYPAISA,
        "Easy Paisa": PaymentMethod.EASYPAISA,
        "Bank Transfer": PaymentMethod.BANK_TRANSFER,
        "Other": PaymentMethod.OTHER,
    }
    pm_raw = (payload.payment_method or "Cash").strip()
    pm_title = pm_raw.title()
    if pm_title not in _PM_ALIAS_MAP:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                f"Invalid payment method '{pm_raw}'. "
                f"Accepted values: {sorted(_PM_ALIAS_MAP.keys())}"
            ),
        )
    payment_method_enum = _PM_ALIAS_MAP[pm_title]

    # Parse receipt date safely
    expense_date = datetime.now(timezone.utc)
    if payload.receipt_date:
        try:
            clean_date_str = payload.receipt_date.strip().replace("Z", "+00:00")
            expense_date = datetime.fromisoformat(clean_date_str)
            if expense_date.tzinfo is None:
                expense_date = expense_date.replace(tzinfo=timezone.utc)
        except ValueError:
            # Fallback to current UTC if invalid date format
            expense_date = datetime.now(timezone.utc)

    merchant_clean = payload.merchant_name.strip()
    title = f"{category_enum.value} - {merchant_clean}" if merchant_clean else f"{category_enum.value} Receipt"

    expense_in = ExpenseCreate(
        title=title,
        amount=paisa_to_pkr_float(grand_total_paisa),
        amount_paisa=grand_total_paisa,
        currency="PKR",
        category=category_enum,
        merchant=merchant_clean or None,
        payment_method=payment_method_enum,
        expense_date=expense_date,
        source=ExpenseSource.RECEIPT,
        upload_id=upload_id,
        user_id=user_id,
        notes=payload.notes.strip() if payload.notes else None,
        items=expense_items,
    )

    # 4. Save Expense atomically with transactional duplicate-confirmation defense
    try:
        created_expense = expense_repo.create_receipt_expense_atomic(
            expense_in=expense_in,
            upload_id=upload_id,
        )
    except ReceiptAlreadyConfirmedError as exc:
        logger.warning(
            "Duplicate confirmation attempt: upload_id '%s' by user '%s'",
            upload_id,
            user_id,
        )
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Receipt '{upload_id}' has already been confirmed and saved as an expense.",
        )
    except Exception as exc:
        logger.error(
            "Transactional failure while saving receipt expense '%s': %s",
            upload_id,
            exc,
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to save expense due to a database transaction error.",
        )

    return ReceiptConfirmationResponse(
        upload_id=upload_id,
        expense_id=created_expense.expense_id,
        status="confirmed",
        amount=created_expense.amount,
        amount_paisa=created_expense.amount_paisa,
        items_count=len(created_expense.items),
        category=created_expense.category.value,
        merchant=created_expense.merchant,
        created_at=created_expense.created_at.isoformat(),
        message="Receipt confirmed and expense saved successfully.",
    )

