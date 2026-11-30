"""Transcribe and categorize a spoken expense without writing financial data."""

import json
import logging
from typing import List, Optional

from groq import APIConnectionError, APIStatusError, Groq, GroqError, RateLimitError
from pydantic import BaseModel, Field, ValidationError

from app.core.config import settings
from app.models.expense import ExpenseCategory
from app.models.voice_expense import VoiceExpenseItem, VoiceExpenseResponse

logger = logging.getLogger("kharcha.services.voice_expense")

TRANSCRIPTION_MODEL = "whisper-large-v3-turbo"
VOICE_PARSE_MAX_TOKENS = 1000


class ParsedVoiceExpenseItem(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    amount: Optional[float] = Field(default=None, gt=0)
    category: ExpenseCategory = ExpenseCategory.OTHER
    merchant: Optional[str] = Field(default=None, max_length=150)
    confidence: float = Field(default=0, ge=0, le=1)


class ParsedVoiceExpense(BaseModel):
    transcript: Optional[str] = None
    expenses: List[ParsedVoiceExpenseItem] = Field(default_factory=list)
    # Legacy single-expense fields for fallback
    title: Optional[str] = Field(default=None, max_length=200)
    amount: Optional[float] = Field(default=None, gt=0)
    category: ExpenseCategory = ExpenseCategory.OTHER
    merchant: Optional[str] = Field(default=None, max_length=150)
    confidence: float = Field(default=0, ge=0, le=1)
    warnings: list[str] = Field(default_factory=list)


class VoiceExpenseService:
    def __init__(self, groq_client: Optional[Groq] = None):
        self._client = groq_client

    @property
    def client(self) -> Groq:
        if self._client is None:
            if not settings.GROQ_API_KEY or not settings.GROQ_API_KEY.strip():
                raise RuntimeError("Voice expense processing is not configured.")
            # Voice must not transparently repeat billable inference calls.
            self._client = Groq(api_key=settings.GROQ_API_KEY, max_retries=0)
        return self._client

    def _extract_expense(self, transcript: str) -> VoiceExpenseResponse:
        clean_transcript = transcript.strip()
        if not clean_transcript:
            raise ValueError("No speech or text was recognized. Try speaking clearly and recording again.")

        try:
            completion = self.client.chat.completions.create(
                model=settings.GROQ_MODEL,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "Extract ALL household expenses mentioned in this speech or voice note. Return JSON only. "
                            "The user is in Pakistan and communicates in Roman Urdu, Urdu, or English. "
                            "STRICT LANGUAGE SCRIPT RULE: NEVER use Hindi or Devanagari script. "
                            "TRANSLATION & ENGLISH NAMING RULE: "
                            "For 'title', extract and translate into clear English or clean Roman Urdu with its English grocery/household meaning "
                            "(e.g. if the user says 'Aata lia' or 'آٹا' -> 'Wheat Flour (Atta)', 'Doodh' -> 'Milk (Doodh)', 'Chini' -> 'Sugar (Chini)', "
                            "'Petrol dalwaya' -> 'Fuel / Petrol', 'Chai patti' -> 'Tea (Chai)', 'Anday' -> 'Eggs (Anday)', 'Ghee' -> 'Cooking Oil / Ghee', "
                            "'Sabzi li' -> 'Vegetables (Sabzi)', 'Gosht' -> 'Meat / Chicken', 'Bijli ka bill' -> 'Electricity Bill'). "
                            "If the input is already in English, retain it cleanly. "
                            "Always output 'transcript' in Roman Urdu or English. "
                            "Never invent amounts or merchants. Amounts without currency are PKR. "
                            "Categories: Groceries, Electricity, Gas, Water, Fuel & Transport, Education, Healthcare, Home Maintenance, Entertainment, Other. "
                            "If the user mentions multiple expenses in one sentence (e.g. '500 ka petrol aur 200 ka doodh'), "
                            "put ALL of them in the 'expenses' array. Each item must have title, amount (or null), category, merchant (or null), confidence 0..1. "
                            "Schema: {\"transcript\":string,\"expenses\":[{\"title\":string,\"amount\":number or null,"
                            "\"category\":string,\"merchant\":null,\"confidence\":number}],\"warnings\":[]}"
                        ),
                    },
                    {"role": "user", "content": clean_transcript},
                ],
                response_format={"type": "json_object"},
                temperature=0,
                max_tokens=VOICE_PARSE_MAX_TOKENS,
            )
            choice = completion.choices[0]
            if getattr(choice, "finish_reason", None) == "length":
                raise ValueError("Expense details were incomplete. Please repeat the voice entry.")
            raw_content = choice.message.content
            if not isinstance(raw_content, str) or not raw_content.strip():
                raise ValueError("The expense could not be understood. Please repeat the voice entry.")
            try:
                parsed = ParsedVoiceExpense.model_validate_json(raw_content)
            except (ValidationError, ValueError) as exc:
                raise ValueError("The expense details were incomplete. Please repeat the voice entry.") from exc

            final_transcript = (
                parsed.transcript.strip()
                if (parsed.transcript and parsed.transcript.strip())
                else clean_transcript
            )

            # Build the multi-expense list from the 'expenses' array.
            # Also handle legacy single-field responses as a fallback.
            expense_items = []
            if parsed.expenses:
                for item in parsed.expenses:
                    expense_items.append(VoiceExpenseItem(
                        title=item.title,
                        amount=item.amount,
                        category=item.category,
                        merchant=item.merchant,
                        confidence=item.confidence,
                    ))
            elif parsed.title or parsed.amount:
                # Legacy single-expense fallback
                expense_items.append(VoiceExpenseItem(
                    title=parsed.title,
                    amount=parsed.amount,
                    category=parsed.category,
                    merchant=parsed.merchant,
                    confidence=parsed.confidence,
                ))

            # Populate top-level fields from first expense for backwards compatibility
            first = expense_items[0] if expense_items else None
            return VoiceExpenseResponse(
                transcript=final_transcript,
                title=first.title if first else None,
                amount=first.amount if first else None,
                category=first.category if first else ExpenseCategory.OTHER,
                merchant=first.merchant if first else None,
                confidence=first.confidence if first else 0.0,
                warnings=parsed.warnings,
                expenses=expense_items,
            )
        except APIStatusError as exc:
            err_msg = ""
            try:
                if hasattr(exc, "response") and exc.response:
                    err_msg = str(exc.response.json().get("error", {}).get("message", ""))
            except Exception:
                pass
            if "failed to generate json" in err_msg.lower() or "json_validate_failed" in str(exc).lower():
                logger.info(
                    "JSON mode validation failed on transcript '%s'; falling back to review draft.",
                    clean_transcript,
                )
                return VoiceExpenseResponse(
                    transcript=clean_transcript,
                    title=clean_transcript[:100],
                    amount=None,
                    category=ExpenseCategory.OTHER,
                    merchant=None,
                    confidence=0.1,
                    warnings=["AI recognized speech but could not identify a clear amount. Please enter the amount below."],
                    expenses=[],
                )
            raise

    def parse_text(self, text: str) -> VoiceExpenseResponse:
        try:
            return self._extract_expense(text)
        except (RateLimitError, APIConnectionError, APIStatusError, GroqError):
            raise

    def parse_audio(self, audio_bytes: bytes, filename: str, content_type: str) -> VoiceExpenseResponse:
        try:
            transcription = self.client.audio.transcriptions.create(
                file=(filename, audio_bytes, content_type),
                model=TRANSCRIPTION_MODEL,
                response_format="json",
                prompt="KharchaAI Pakistani household expenses: Biryani, Petrol, Bijli ka bill, Doodh, Atta, Sabzi, Gosht, Chai, Rashan, Gas bill, Groceries.",
            )
            transcript = getattr(transcription, "text", "")
            if not isinstance(transcript, str) or not transcript.strip():
                raise ValueError("No speech was recognized. Try speaking clearly and recording again.")

            return self._extract_expense(transcript)
        except (RateLimitError, APIConnectionError, APIStatusError, GroqError):
            raise


voice_expense_service = VoiceExpenseService()
