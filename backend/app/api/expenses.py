"""Expense management endpoints."""

from datetime import datetime
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from groq import APIConnectionError, APIStatusError, GroqError, RateLimitError

from app.api.deps import get_current_user, AuthenticatedUser
from app.core.categories import normalize_category
from app.models.expense import Expense, ExpenseCreate, ExpenseUpdate, ExpenseCategory
from app.models.voice_expense import VoiceExpenseResponse, VoiceTextParseRequest
from app.repositories.expense_repository import expense_repo
from app.services.voice_expense_service import voice_expense_service
from app.core.config import settings

router = APIRouter(prefix="/expenses", tags=["Expenses"])
logger = logging.getLogger("kharcha.api.expenses")

VOICE_AUDIO_TYPES = {
    "audio/webm", "audio/mp4", "audio/m4a", "audio/x-m4a", "audio/mpeg", "audio/wav", "audio/ogg",
    "video/webm", "application/octet-stream",
}


@router.post("/voice/parse-text", response_model=VoiceExpenseResponse)
async def parse_voice_expense_text(
    payload: VoiceTextParseRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Categorize and extract an expense from spoken text or Roman Urdu/Urdu/English notes."""
    del current_user
    try:
        return voice_expense_service.parse_text(payload.text)
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Voice expense processing is not configured on this backend.")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RateLimitError:
        raise HTTPException(status_code=429, detail="Voice processing is rate limited. Wait before trying again.")
    except APIConnectionError as exc:
        logger.warning("Voice provider connection failed (%s).", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Could not reach the voice processing service. Retry shortly.")
    except APIStatusError as exc:
        provider_status = getattr(exc, "status_code", None)
        err_msg = ""
        try:
            if hasattr(exc, "response") and exc.response:
                err_data = exc.response.json()
                if isinstance(err_data, dict):
                    err_msg = err_data.get("error", {}).get("message", "")
        except Exception:
            pass
        logger.warning(
            "Voice provider rejected the request (%s, HTTP %s: %s).",
            type(exc).__name__,
            provider_status,
            err_msg,
        )
        if provider_status in (401, 403):
            detail = "Voice provider authentication was rejected. Check the server-side provider configuration."
        elif provider_status == 404:
            detail = "The configured voice model was not found by the provider. Check the server-side model setting."
        elif provider_status == 400:
            if "could not process" in err_msg.lower() or "valid media file" in err_msg.lower():
                detail = "Recording was too short or unclear. Please speak clearly for at least 2 seconds and record again."
            else:
                detail = f"Voice recording issue: {err_msg or 'Invalid audio recording format. Try again.'}"
        else:
            safe_status = provider_status if isinstance(provider_status, int) and 400 <= provider_status <= 599 else 502
            detail = f"The voice provider returned HTTP {safe_status}: {err_msg or 'Try recording again.'}"
        raise HTTPException(status_code=502, detail=detail)
    except GroqError as exc:
        logger.warning("Voice provider returned an unusable response (%s).", type(exc).__name__)
        raise HTTPException(status_code=502, detail="The voice service returned an unreadable result. Try again.")


@router.post("/voice/parse", response_model=VoiceExpenseResponse)
async def parse_voice_expense(
    file: UploadFile = File(..., description="Short spoken expense recording (max 10 MB)."),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Transcribe and categorize audio for the authenticated user; does not save an expense."""
    del current_user  # Authentication is mandatory; identity is never accepted from the request body.
    content_type = (file.content_type or "").split(";")[0].strip().lower()
    if content_type not in VOICE_AUDIO_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported audio format. Record audio in WebM or M4A format.")

    audio = bytearray()
    try:
        while True:
            chunk = await file.read(64 * 1024)
            if not chunk:
                break
            audio.extend(chunk)
            if len(audio) > settings.MAX_UPLOAD_SIZE_BYTES:
                raise HTTPException(status_code=413, detail="Voice recording exceeds the 10 MB limit.")
    finally:
        await file.close()

    if not audio:
        raise HTTPException(status_code=400, detail="Voice recording is empty. Record your expense and try again.")

    try:
        return voice_expense_service.parse_audio(
            bytes(audio), file.filename or "voice-entry.webm", content_type
        )
    except RuntimeError:
        raise HTTPException(status_code=503, detail="Voice expense processing is not configured on this backend.")
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))
    except RateLimitError:
        raise HTTPException(status_code=429, detail="Voice processing is rate limited. Wait before trying again.")
    except APIConnectionError as exc:
        logger.warning("Voice provider connection failed (%s).", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Could not reach the voice processing service. Retry shortly.")
    except APIStatusError as exc:
        provider_status = getattr(exc, "status_code", None)
        err_msg = ""
        try:
            if hasattr(exc, "response") and exc.response:
                err_data = exc.response.json()
                if isinstance(err_data, dict):
                    err_msg = err_data.get("error", {}).get("message", "")
        except Exception:
            pass
        logger.warning(
            "Voice provider rejected the audio request (%s, HTTP %s: %s).",
            type(exc).__name__,
            provider_status,
            err_msg,
        )
        if provider_status in (401, 403):
            detail = "Voice provider authentication was rejected. Check the server-side provider configuration."
        elif provider_status == 404:
            detail = "The configured voice model was not found by the provider. Check the server-side model setting."
        elif provider_status == 400:
            if "could not process" in err_msg.lower() or "valid media file" in err_msg.lower():
                detail = "Recording was too short or speech was unclear. Please speak clearly for at least 2 seconds and record again."
            else:
                detail = f"Audio recording issue: {err_msg or 'Unreadable audio format. Try recording again.'}"
        else:
            safe_status = provider_status if isinstance(provider_status, int) and 400 <= provider_status <= 599 else 502
            detail = f"The voice provider returned HTTP {safe_status}: {err_msg or 'Try recording again.'}"
        raise HTTPException(status_code=502, detail=detail)
    except GroqError as exc:
        logger.warning("Voice provider returned an unusable response (%s).", type(exc).__name__)
        raise HTTPException(status_code=502, detail="The voice service returned an unreadable result. Record the expense again.")


@router.post("", response_model=Expense, status_code=status.HTTP_201_CREATED)
def create_expense(
    expense_in: ExpenseCreate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Record a new household expense.

    User identity is bound strictly to current_user.user_id regardless of body payload.
    """
    # Enforce authenticated user scope
    expense_in.user_id = current_user.user_id
    try:
        return expense_repo.create_expense(expense_in)
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to record expense.",
        )


@router.get("", response_model=List[Expense])
def list_expenses(
    start_date: Optional[datetime] = Query(None, description="Start date filter (UTC)"),
    end_date: Optional[datetime] = Query(None, description="End date filter (UTC)"),
    category: Optional[str] = Query(None, description="Category filter (case-insensitive)"),
    limit: int = Query(50, ge=1, le=200, description="Max results per page"),
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """List paginated expenses owned by the authenticated user with optional filters."""
    cat_enum: Optional[ExpenseCategory] = None
    if category:
        cat_enum = normalize_category(category)

    try:
        return expense_repo.list_expenses(
            user_id=current_user.user_id,
            start_date=start_date,
            end_date=end_date,
            category=cat_enum,
            limit=limit,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve expenses.",
        )


@router.get("/{expense_id}", response_model=Expense)
def get_expense(
    expense_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Retrieve an expense by ID owned by the authenticated user."""
    expense = expense_repo.get_expense(expense_id, user_id=current_user.user_id)
    if not expense:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense '{expense_id}' not found or access denied.",
        )
    return expense


@router.patch("/{expense_id}", response_model=Expense)
def update_expense(
    expense_id: str,
    expense_update: ExpenseUpdate,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Update an expense owned strictly by the authenticated user."""
    existing = expense_repo.get_expense(expense_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense '{expense_id}' not found or access denied.",
        )

    try:
        updated = expense_repo.update_expense(
            expense_id=expense_id,
            expense_in=expense_update,
            user_id=current_user.user_id,
        )
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Update target not found.",
            )
        return updated
    except ValueError as ve:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(ve))


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_expense(
    expense_id: str,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Delete an expense owned strictly by the authenticated user."""
    existing = expense_repo.get_expense(expense_id, user_id=current_user.user_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Expense '{expense_id}' not found or access denied.",
        )

    deleted = expense_repo.delete_expense(expense_id, user_id=current_user.user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete expense record.",
        )
    return None
