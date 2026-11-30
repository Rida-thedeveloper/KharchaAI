"""Mocked unit tests for spoken expense transcription and extraction."""

import json
import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock

from app.services.voice_expense_service import (
    TRANSCRIPTION_MODEL,
    VOICE_PARSE_MAX_TOKENS,
    VoiceExpenseService,
)


class TestVoiceExpenseService(unittest.TestCase):
    def make_client(self, transcript, parsed):
        client = MagicMock()
        client.audio.transcriptions.create.return_value = SimpleNamespace(text=transcript)
        choice = MagicMock()
        choice.finish_reason = "stop"
        choice.message.content = parsed if isinstance(parsed, str) else json.dumps(parsed, ensure_ascii=False)
        completion = MagicMock()
        completion.choices = [choice]
        client.chat.completions.create.return_value = completion
        return client

    def test_roman_urdu_expense_is_transcribed_and_categorized(self):
        client = self.make_client(
            "Mainay 200 ki biryani khayi hai",
            {"title": "Biryani", "amount": 200, "category": "Groceries", "merchant": None, "confidence": 0.91, "warnings": []},
        )

        result = VoiceExpenseService(client).parse_audio(b"audio", "entry.webm", "audio/webm")

        self.assertEqual(result.transcript, "Mainay 200 ki biryani khayi hai")
        self.assertEqual(result.amount, 200)
        self.assertEqual(result.title, "Biryani")
        self.assertEqual(result.category.value, "Groceries")
        client.audio.transcriptions.create.assert_called_once()
        self.assertEqual(client.audio.transcriptions.create.call_args.kwargs["model"], TRANSCRIPTION_MODEL)
        self.assertEqual(client.chat.completions.create.call_args.kwargs["max_tokens"], VOICE_PARSE_MAX_TOKENS)

    def test_english_expense_preserves_merchant(self):
        client = self.make_client(
            "I spent 450 rupees at Chai Point",
            {"title": "Tea", "amount": 450, "category": "Groceries", "merchant": "Chai Point", "confidence": 0.95, "warnings": []},
        )
        result = VoiceExpenseService(client).parse_audio(b"audio", "entry.m4a", "audio/mp4")
        self.assertEqual(result.amount, 450)
        self.assertEqual(result.merchant, "Chai Point")

    def test_parse_text_direct_roman_urdu(self):
        client = self.make_client(
            "Mainay 500 ka petrol dalwaya",
            {"title": "petrol", "amount": 500, "category": "Fuel & Transport", "merchant": None, "confidence": 0.95, "warnings": []},
        )
        result = VoiceExpenseService(client).parse_text("Mainay 500 ka petrol dalwaya")
        self.assertEqual(result.amount, 500)
        self.assertEqual(result.title, "petrol")
        self.assertEqual(result.category.value, "Fuel & Transport")

    def test_urdu_script_is_preserved_in_transcript_and_expense_title(self):
        client = self.make_client(
            "میں نے دو سو کی بریانی کھائی",
            {"title": "بریانی", "amount": 200, "category": "Groceries", "merchant": None, "confidence": 0.88, "warnings": []},
        )
        result = VoiceExpenseService(client).parse_audio(b"audio", "entry.webm", "audio/webm")
        self.assertEqual(result.transcript, "میں نے دو سو کی بریانی کھائی")
        self.assertEqual(result.title, "بریانی")

    def test_missing_amount_returns_reviewable_incomplete_draft(self):
        client = self.make_client(
            "I bought some tea",
            {"title": "Tea", "amount": None, "category": "Groceries", "merchant": None, "confidence": 0.55, "warnings": ["Amount not spoken"]},
        )
        result = VoiceExpenseService(client).parse_audio(b"audio", "entry.webm", "audio/webm")
        self.assertIsNone(result.amount)
        self.assertIn("Amount not spoken", result.warnings)

    def test_invalid_json_is_never_reported_as_success(self):
        client = self.make_client("I spent 200 on biryani", "{incomplete")
        with self.assertRaises(ValueError):
            VoiceExpenseService(client).parse_audio(b"audio", "entry.webm", "audio/webm")

    def test_truncated_parse_is_rejected(self):
        client = self.make_client("I spent 200 on biryani", "{}")
        client.chat.completions.create.return_value.choices[0].finish_reason = "length"
        with self.assertRaises(ValueError):
            VoiceExpenseService(client).parse_audio(b"audio", "entry.webm", "audio/webm")

    def test_empty_audio_transcript_is_rejected(self):
        client = self.make_client("  ", {})
        with self.assertRaises(ValueError):
            VoiceExpenseService(client).parse_audio(b"audio", "entry.webm", "audio/webm")


if __name__ == "__main__":
    unittest.main()
