"""Unit and Integration Test Suite for KharchaAI Receipt Extraction API (Phase 5B).

Tests:
1. Valid receipt extraction response with itemized line items and reconciliation.
2. Missing merchant name handled safely (null).
3. Missing receipt date handled safely (null).
4. Missing line-item prices handled safely without crash.
5. Unreadable/blurry receipt image flagged with low confidence and warnings.
6. Non-receipt image detected and flagged (is_receipt = False).
7. Invalid model response (malformed JSON) handled gracefully.
8. Provider timeout / APIConnectionError handled (503 Service Unavailable).
9. Provider RateLimitError handled (429 Too Many Requests).
10. Provider APIStatusError / GroqError handled (502 Bad Gateway).
11. Unauthorized extraction rejected (401 Unauthorized).
12. Cross-user receipt access prevention (User B cannot extract User A's upload).
13. Unsupported PDF extraction rejection (400 Bad Request).
14. Financial total mismatch detection without mutating extracted numbers.
"""

import io
import json
import os
import tempfile
import unittest
from unittest.mock import MagicMock, patch

from fastapi.testclient import TestClient
from groq import APIConnectionError, APIStatusError, RateLimitError

from app.main import app
from app.models.receipt import ReceiptExtractionData
from app.services.receipt_extraction_service import (
    MAX_OCR_OUTPUT_TOKENS,
    ReceiptExtractionService,
    validate_financials,
)
from app.services.storage_service import LocalStorageService
import app.api.receipts as receipts_module
import app.services.receipt_extraction_service as extraction_module

# Fixtures
VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00" + b"\x00" * 50
VALID_PNG_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01" + b"\x00" * 50
VALID_PDF_BYTES = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"


class TestReceiptExtractionAPI(unittest.TestCase):
    """Test suite for POST /api/v1/receipts/{upload_id}/extract endpoint."""

    @classmethod
    def setUpClass(cls):
        os.environ["ALLOW_DEV_AUTH"] = "true"
        cls.client = TestClient(app)
        cls.auth_user_a = {"Authorization": "Bearer dev-user_extract_a"}
        cls.auth_user_b = {"Authorization": "Bearer dev-user_extract_b"}
        cls._original_groq_client = extraction_module.receipt_extraction_service._groq_client
        extraction_module.receipt_extraction_service._groq_client = MagicMock()

    @classmethod
    def tearDownClass(cls):
        extraction_module.receipt_extraction_service._groq_client = cls._original_groq_client

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.test_storage = LocalStorageService(base_dir=self.temp_dir.name)

        self._orig_api_storage = receipts_module.storage_service
        self._orig_svc_storage = extraction_module.receipt_extraction_service.storage
        receipts_module.storage_service = self.test_storage
        extraction_module.receipt_extraction_service.storage = self.test_storage

    def tearDown(self):
        receipts_module.storage_service = self._orig_api_storage
        extraction_module.receipt_extraction_service.storage = self._orig_svc_storage
        self.temp_dir.cleanup()

    def _upload_test_file(self, file_bytes: bytes, filename: str, auth_headers: dict) -> str:
        """Helper to upload a file and return upload_id."""
        resp = self.client.post(
            "/api/v1/receipts/upload",
            files={"file": (filename, io.BytesIO(file_bytes), "image/jpeg")},
            headers=auth_headers,
        )
        self.assertIn(resp.status_code, (200, 201), f"Upload helper failed: {resp.text}")
        return resp.json()["upload_id"]

    def _make_mock_groq_response(self, content_dict: dict) -> MagicMock:
        mock_choice = MagicMock()
        mock_choice.message.content = json.dumps(content_dict)
        mock_resp = MagicMock()
        mock_resp.choices = [mock_choice]
        return mock_resp

    def test_valid_receipt_extraction_success(self):
        """Verify successful extraction and mathematical validation of a valid receipt."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "grocery_bill.jpg", self.auth_user_a)

        mock_data = {
            "is_receipt": True,
            "merchant_name": "Imtiaz Super Market",
            "receipt_date": "2026-11-28",
            "currency": "PKR",
            "subtotal": 1250.0,
            "tax": 50.0,
            "discount": 0.0,
            "grand_total": 1300.0,
            "line_items": [
                {"name": "Atta 10kg", "quantity": 1.0, "unit_price": 850.0, "line_total": 850.0, "confidence": 0.95},
                {"name": "Dal Chana 1kg", "quantity": 2.0, "unit_price": 200.0, "line_total": 400.0, "confidence": 0.92},
            ],
            "payment_method": "cash",
            "notes": "Counter 4 Invoice #8831",
            "overall_confidence": 0.96,
            "warnings": [],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ) as mock_create:
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["upload_id"], upload_id)
        self.assertEqual(data["extracted_data"]["merchant_name"], "Imtiaz Super Market")
        self.assertEqual(data["extracted_data"]["currency"], "PKR")
        self.assertEqual(data["extracted_data"]["grand_total"], 1300.0)
        self.assertEqual(len(data["extracted_data"]["line_items"]), 2)
        self.assertTrue(data["financial_validation"]["is_valid"])
        self.assertEqual(data["financial_validation"]["calculated_items_total"], 1250.0)
        self.assertEqual(data["financial_validation"]["expected_grand_total"], 1300.0)
        self.assertEqual(data["financial_validation"]["discrepancy"], 0.0)

        call = mock_create.call_args
        self.assertEqual(call.kwargs["model"], "qwen/qwen3.8-27b")
        image_part = call.kwargs["messages"][0]["content"][1]
        self.assertEqual(image_part["type"], "image_url")
        self.assertTrue(image_part["image_url"]["url"].startswith("data:image/jpeg;base64,"))
        self.assertEqual(call.kwargs["response_format"], {"type": "json_object"})

    def test_missing_merchant_name(self):
        """Verify handling when merchant name is not printed or unreadable (null)."""
        upload_id = self._upload_test_file(VALID_PNG_BYTES, "receipt_no_store.png", self.auth_user_a)

        mock_data = {
            "is_receipt": True,
            "merchant_name": None,
            "receipt_date": "2026-11-20",
            "currency": "PKR",
            "subtotal": 500.0,
            "tax": None,
            "discount": None,
            "grand_total": 500.0,
            "line_items": [{"name": "Milk Pack 1L", "quantity": 2.0, "unit_price": 250.0, "line_total": 500.0, "confidence": 0.9}],
            "payment_method": "easypaisa",
            "overall_confidence": 0.85,
            "warnings": ["Merchant name is torn and unreadable"],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIsNone(data["extracted_data"]["merchant_name"])
        self.assertEqual(data["extracted_data"]["grand_total"], 500.0)

    def test_missing_receipt_date(self):
        """Verify handling when receipt date is omitted or unreadable (null)."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "receipt_no_date.jpg", self.auth_user_a)

        mock_data = {
            "is_receipt": True,
            "merchant_name": "Metro Cash & Carry",
            "receipt_date": None,
            "currency": "PKR",
            "subtotal": 800.0,
            "tax": 0.0,
            "discount": 0.0,
            "grand_total": 800.0,
            "line_items": [],
            "payment_method": "credit_card",
            "overall_confidence": 0.8,
            "warnings": [],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIsNone(data["extracted_data"]["receipt_date"])
        self.assertEqual(data["extracted_data"]["merchant_name"], "Metro Cash & Carry")

    def test_missing_line_item_prices(self):
        """Verify handling when line item unit prices or totals are missing."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "handwritten_slip.jpg", self.auth_user_a)

        mock_data = {
            "is_receipt": True,
            "merchant_name": "Sabzi Mandi Stall",
            "receipt_date": "2026-11-29",
            "currency": None,
            "subtotal": None,
            "tax": None,
            "discount": None,
            "grand_total": 350.0,
            "line_items": [
                {"name": "Tamatar 1kg", "quantity": 1.0, "unit_price": None, "line_total": None, "confidence": 0.7},
                {"name": "Pyaz 2kg", "quantity": 2.0, "unit_price": None, "line_total": None, "confidence": 0.75},
            ],
            "payment_method": "cash",
            "overall_confidence": 0.65,
            "warnings": ["Line item prices not itemized separately"],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        items = data["extracted_data"]["line_items"]
        self.assertEqual(len(items), 2)
        self.assertIsNone(items[0]["unit_price"])
        self.assertIsNone(items[0]["line_total"])
        self.assertEqual(data["extracted_data"]["grand_total"], 350.0)

    def test_unreadable_blurry_receipt_image(self):
        """Verify that degraded/blurry receipts are flagged with low confidence status."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "blurry.jpg", self.auth_user_a)

        mock_data = {
            "is_receipt": True,
            "merchant_name": None,
            "receipt_date": None,
            "currency": None,
            "subtotal": None,
            "tax": None,
            "discount": None,
            "grand_total": None,
            "line_items": [],
            "payment_method": None,
            "overall_confidence": 0.15,
            "warnings": ["Image is heavily blurred and out of focus."],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "low_confidence")
        self.assertLess(data["extracted_data"]["overall_confidence"], 0.3)
        self.assertIn("blurry", data["message"].lower())

    def test_non_receipt_image(self):
        """Verify detection and friendly flagging when uploaded image is not a receipt."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "pet.jpg", self.auth_user_a)

        mock_data = {
            "is_receipt": False,
            "rejection_reason": "The image shows a cat sleeping on a rug, not a bill or receipt.",
            "merchant_name": None,
            "receipt_date": None,
            "currency": None,
            "subtotal": None,
            "tax": None,
            "discount": None,
            "grand_total": None,
            "line_items": [],
            "payment_method": None,
            "overall_confidence": 0.0,
            "warnings": [],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "not_a_receipt")
        self.assertFalse(data["extracted_data"]["is_receipt"])
        self.assertIn("cat", data["extracted_data"]["rejection_reason"].lower())

    def test_invalid_model_response_malformed_json(self):
        """A malformed model response must be an error, not empty successful OCR."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "bill.jpg", self.auth_user_a)

        mock_choice = MagicMock()
        mock_choice.message.content = "Malformed: {is_receipt: True, broken json"
        mock_resp = MagicMock()
        mock_resp.choices = [mock_choice]

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=mock_resp,
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 502)
        self.assertIn("provider error", resp.json()["detail"].lower())

    def test_empty_model_response_is_provider_error(self):
        """An empty provider completion must not be converted into a successful empty object."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "empty_model_response.jpg", self.auth_user_a)
        mock_choice = MagicMock()
        mock_choice.message.content = "  "
        mock_resp = MagicMock()
        mock_resp.choices = [mock_choice]

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=mock_resp,
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 502)
        self.assertIn("empty response", resp.json()["detail"].lower())

    def test_empty_json_response_is_unreadable_not_success(self):
        """A syntactically valid but empty object must be clearly reported as unreadable."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "empty_json_response.jpg", self.auth_user_a)

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response({}),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "unreadable")
        self.assertIn("no readable receipt fields", data["message"].lower())
        self.assertIsNone(data["extracted_data"]["grand_total"])

    def test_missing_groq_key_returns_actionable_service_unavailable(self):
        """Missing server-side OCR configuration is distinct from invalid receipt input."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "missing_provider_key.jpg", self.auth_user_a)

        with patch.object(extraction_module.receipt_extraction_service, "_groq_client", None), patch.object(
            extraction_module.settings, "GROQ_API_KEY", None
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 503)
        self.assertIn("GROQ_API_KEY", resp.json()["detail"])

    def test_provider_api_connection_error(self):
        """Verify 503 response when Groq connection fails."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "bill.jpg", self.auth_user_a)

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            side_effect=APIConnectionError(request=MagicMock()),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 503)
        self.assertIn("reach", resp.json()["detail"].lower())

    def test_provider_rate_limit_error(self):
        """Verify 429 response when Groq rate limit is exceeded."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "bill.jpg", self.auth_user_a)
        provider_response = MagicMock(status_code=429)
        provider_response.headers = {
            "retry-after": "17",
            "x-ratelimit-limit-tokens": "8000",
            "x-ratelimit-remaining-tokens": "0",
            "x-ratelimit-reset-tokens": "17s",
            "x-ratelimit-limit-requests": "1000",
            "x-ratelimit-remaining-requests": "998",
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            side_effect=RateLimitError("TPM exceeded", response=provider_response, body=None),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 429)
        self.assertIn("rate limit", resp.json()["detail"].lower())
        self.assertEqual(resp.headers.get("retry-after"), "17")
        self.assertEqual(resp.headers.get("x-ratelimit-remaining-tokens"), "0")
        self.assertEqual(resp.headers.get("x-ratelimit-remaining-requests"), "998")

    def test_rate_limit_header_filter_forwards_only_quota_metadata(self):
        """Do not leak provider authorization or request headers to API clients."""
        provider_response = MagicMock()
        provider_response.headers = {
            "retry-after": "17",
            "x-ratelimit-remaining-tokens": "0",
            "authorization": "must-not-forward",
            "set-cookie": "must-not-forward",
        }
        self.assertEqual(
            receipts_module._safe_rate_limit_headers(provider_response),
            {"retry-after": "17", "x-ratelimit-remaining-tokens": "0"},
        )

    def test_provider_rate_limit_without_retry_header(self):
        """429 remains safe and actionable when the provider omits Retry-After."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "bill.jpg", self.auth_user_a)
        provider_response = MagicMock(status_code=429)
        provider_response.headers = {"x-ratelimit-remaining-tokens": "0"}
        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            side_effect=RateLimitError("rate limit", response=provider_response, body=None),
        ):
            resp = self.client.post(f"/api/v1/receipts/{upload_id}/extract", headers=self.auth_user_a)
        self.assertEqual(resp.status_code, 429)
        self.assertIsNone(resp.headers.get("retry-after"))
        self.assertEqual(resp.headers.get("x-ratelimit-remaining-tokens"), "0")

    def test_provider_general_status_error(self):
        """Verify 502 response on Groq API 500 error."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "bill.jpg", self.auth_user_a)

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            side_effect=APIStatusError("Internal Server Error", response=MagicMock(status_code=500), body=None),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 502)
        self.assertIn("provider error", resp.json()["detail"].lower())

    def test_unauthenticated_extraction_rejection(self):
        """Verify 401 rejection when no Authorization header is present."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "bill.jpg", self.auth_user_a)

        resp = self.client.post(f"/api/v1/receipts/{upload_id}/extract")
        self.assertEqual(resp.status_code, 401)

    def test_cross_user_receipt_access_prevention(self):
        """Verify User B cannot extract or access User A's uploaded receipt."""
        upload_id_a = self._upload_test_file(VALID_JPEG_BYTES, "user_a_secret_bill.jpg", self.auth_user_a)

        # User B attempts to extract User A's upload
        resp = self.client.post(
            f"/api/v1/receipts/{upload_id_a}/extract",
            headers=self.auth_user_b,
        )

        self.assertEqual(resp.status_code, 404)
        self.assertIn("not found or unauthorized", resp.json()["detail"].lower())

    def test_unsupported_pdf_extraction_rejection(self):
        """Verify that extracting a PDF returns 400 Bad Request with clear guidance."""
        upload_id_pdf = self._upload_test_file(VALID_PDF_BYTES, "utility_bill.pdf", self.auth_user_a)

        resp = self.client.post(
            f"/api/v1/receipts/{upload_id_pdf}/extract",
            headers=self.auth_user_a,
        )

        self.assertEqual(resp.status_code, 400)
        self.assertIn("pdf receipt extraction is not supported", resp.json()["detail"].lower())

    def test_financial_total_mismatch_detection(self):
        """Verify reconciliation flags calculation errors without mutating extracted values."""
        upload_id = self._upload_test_file(VALID_JPEG_BYTES, "tampered_receipt.jpg", self.auth_user_a)

        # Subtotal: 1000, Tax: 100, Discount: 0 -> Expected Grand Total: 1100
        # But reported grand_total is 1500 (discrepancy of 400)
        mock_data = {
            "is_receipt": True,
            "merchant_name": "Corner Grocery",
            "receipt_date": "2026-11-25",
            "currency": "PKR",
            "subtotal": 1000.0,
            "tax": 100.0,
            "discount": 0.0,
            "grand_total": 1500.0,
            "line_items": [
                {"name": "Rice 5kg", "quantity": 1.0, "unit_price": 500.0, "line_total": 500.0, "confidence": 0.9},
                {"name": "Sugar 5kg", "quantity": 1.0, "unit_price": 500.0, "line_total": 500.0, "confidence": 0.9},
            ],
            "payment_method": "cash",
            "overall_confidence": 0.9,
            "warnings": [],
        }

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            return_value=self._make_mock_groq_response(mock_data),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "reconciliation_warning")
        # Critical test: reported grand total must remain 1500.0 (NEVER mutated to 1100.0)
        self.assertEqual(data["extracted_data"]["grand_total"], 1500.0)
        # Validation result captures the discrepancy
        val = data["financial_validation"]
        self.assertFalse(val["is_valid"])
        self.assertEqual(val["expected_grand_total"], 1100.0)
        self.assertEqual(val["reported_grand_total"], 1500.0)
        self.assertEqual(val["discrepancy"], 400.0)
        self.assertTrue(len(val["warnings"]) > 0)
        self.assertIn("reconciliation mismatch", val["warnings"][0].lower())


class TestReceiptOCRTokenAndSegmentation(unittest.TestCase):
    """Provider-independent tests for bounded, complete OCR extraction."""

    @staticmethod
    def _provider_response(data, finish_reason="stop"):
        choice = MagicMock()
        choice.finish_reason = finish_reason
        choice.message.content = data if isinstance(data, str) else json.dumps(data, ensure_ascii=False)
        response = MagicMock()
        response.choices = [choice]
        return response

    @staticmethod
    def _image(width, height):
        from PIL import Image
        buffer = io.BytesIO()
        Image.new("RGB", (width, height), "white").save(buffer, format="JPEG")
        return buffer.getvalue()

    @staticmethod
    def _run_immediate(coroutine):
        """Run the current synchronous-I/O coroutine body without Windows socket setup."""
        try:
            coroutine.send(None)
        except StopIteration as completed:
            return completed.value
        raise AssertionError("OCR coroutine unexpectedly suspended on asynchronous I/O")

    @staticmethod
    def _summary():
        return {
            "is_receipt": True,
            "merchant_name": "Dukaan",
            "receipt_date": "2026-11-30",
            "currency": "PKR",
            "subtotal": 30,
            "tax": 0,
            "discount": 0,
            "grand_total": 30,
            "line_items": [],
            "payment_method": "cash",
            "notes": "Invoice 123",
            "overall_confidence": 0.95,
            "warnings": [],
        }

    @staticmethod
    def _item(name, total):
        return {"name": name, "quantity": 1, "unit_price": total, "line_total": total, "confidence": 0.9}

    def test_short_receipt_uses_one_json_only_request_with_700_tokens(self):
        client = MagicMock()
        client.chat.completions.create.return_value = self._provider_response(self._summary())
        service = ReceiptExtractionService(groq_client=client)

        result = self._run_immediate(service.extract_from_image_bytes(self._image(700, 900), "image/jpeg"))

        self.assertEqual(client.chat.completions.create.call_count, 1)
        call = client.chat.completions.create.call_args.kwargs
        self.assertEqual(call["max_tokens"], 700)
        self.assertEqual(call["max_tokens"], MAX_OCR_OUTPUT_TOKENS)
        self.assertEqual(call["response_format"], {"type": "json_object"})
        self.assertIn("ONLY one JSON object", call["messages"][0]["content"][0]["text"])
        self.assertEqual(result.merchant_name, "Dukaan")

    def test_long_receipt_uses_overlapping_sections_and_keeps_receipt_fields(self):
        client = MagicMock()
        client.chat.completions.create.side_effect = [
            self._provider_response(self._summary()),
            self._provider_response({"line_items": [self._item("Doodh", 10)], "overall_confidence": 0.9, "warnings": []}),
            self._provider_response({"line_items": [self._item("Doodh", 10), self._item("چینی", 10)], "overall_confidence": 0.9, "warnings": []}),
            self._provider_response({"line_items": [self._item("چینی", 10), self._item("Tea", 10)], "overall_confidence": 0.9, "warnings": []}),
            self._provider_response({"line_items": [], "overall_confidence": 0.9, "warnings": []}),
        ]
        service = ReceiptExtractionService(groq_client=client)

        result = self._run_immediate(service.extract_from_image_bytes(self._image(800, 4000), "image/jpeg"))

        self.assertEqual(client.chat.completions.create.call_count, 5)
        self.assertTrue(all(c.kwargs["max_tokens"] == 700 for c in client.chat.completions.create.call_args_list))
        self.assertEqual(result.merchant_name, "Dukaan")
        self.assertEqual(result.receipt_date, "2026-11-30")
        self.assertEqual([item.name for item in result.line_items], ["Doodh", "چینی", "Tea"])
        self.assertTrue(validate_financials(result).is_valid)

    def test_adjacent_section_merge_deduplicates_only_boundary_overlap(self):
        sections = [
            [self._item_model("A", 1), self._item_model("B", 2)],
            [self._item_model("B", 2), self._item_model("C", 3)],
            [self._item_model("A", 1)],
        ]
        merged = ReceiptExtractionService._merge_overlapping_line_items(sections)
        self.assertEqual([item.name for item in merged], ["A", "B", "C", "A"])

    def test_long_receipt_crops_have_real_pixel_overlap(self):
        from PIL import Image, ImageDraw
        image = Image.new("RGB", (20, 4000), "white")
        draw = ImageDraw.Draw(image)
        for y in range(image.height):
            draw.line((0, y, image.width, y), fill=(y % 256, (y // 256) % 256, 0))

        sections = ReceiptExtractionService._crop_receipt_sections(image)

        self.assertGreater(len(sections), 1)
        self.assertEqual(
            sections[0].crop((0, 1300 - 180, 20, 1300)).tobytes(),
            sections[1].crop((0, 0, 20, 180)).tobytes(),
        )

    @staticmethod
    def _item_model(name, total):
        from app.models.receipt import ReceiptLineItem
        return ReceiptLineItem(name=name, quantity=1, unit_price=total, line_total=total, confidence=0.9)

    def test_incomplete_or_truncated_json_is_rejected(self):
        from groq import GroqError
        for content, finish in (("{\"is_receipt\": true,", "length"), ("{broken", "stop")):
            client = MagicMock()
            client.chat.completions.create.return_value = self._provider_response(content, finish)
            service = ReceiptExtractionService(groq_client=client)
            with self.subTest(finish_reason=finish), self.assertRaises(GroqError):
                self._run_immediate(service.extract_from_image_bytes(self._image(500, 700), "image/jpeg"))

    def test_total_validation_flags_incomplete_or_inconsistent_items(self):
        data = ReceiptExtractionData(
            is_receipt=True,
            subtotal=25,
            tax=0,
            discount=0,
            grand_total=30,
            line_items=[self._item_model("Item", 20)],
        )
        validation = validate_financials(data)
        self.assertFalse(validation.is_valid)
        self.assertEqual(validation.calculated_items_total, 20)
        self.assertEqual(validation.expected_grand_total, 25)


if __name__ == "__main__":
    unittest.main()
