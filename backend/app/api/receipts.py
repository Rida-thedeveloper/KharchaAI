"""REST API Router for Secure Receipt and Bill Uploads.

Handles authenticated file uploads for receipts and utility bills (JPEG, PNG, WEBP, PDF)
with strict magic-byte signature validation, file size enforcement (10 MB),
and user-isolated local filesystem storage.
"""

import logging
import os
from typing import Any, Dict, Optional, Tuple
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from groq import APIConnectionError, APIStatusError, GroqError, RateLimitError

from app.api.deps import AuthenticatedUser, get_current_user
from app.core.config import settings
from app.models.receipt import ReceiptExtractionResponse
from app.services.receipt_extraction_service import receipt_extraction_service
from app.services.storage_service import storage_service

logger = logging.getLogger("kharcha.receipts")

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
        logger.warning("Groq rate limit exceeded during receipt extraction: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="AI vision service rate limit reached. Please wait a moment and try again.",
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

