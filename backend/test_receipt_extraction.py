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
        ):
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
        """Verify graceful fallback when model returns unparseable content."""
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

        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["status"], "low_confidence")
        self.assertTrue(len(data["extracted_data"]["warnings"]) > 0)
        self.assertIn("json", data["extracted_data"]["warnings"][0].lower())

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

        with patch.object(
            extraction_module.receipt_extraction_service.groq_client.chat.completions,
            "create",
            side_effect=RateLimitError("TPM exceeded", response=MagicMock(status_code=429), body=None),
        ):
            resp = self.client.post(
                f"/api/v1/receipts/{upload_id}/extract",
                headers=self.auth_user_a,
            )

        self.assertEqual(resp.status_code, 429)
        self.assertIn("rate limit", resp.json()["detail"].lower())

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


if __name__ == "__main__":
    unittest.main()
