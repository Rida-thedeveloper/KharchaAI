"""Unit and Integration Test Suite for KharchaAI Receipt Upload API.

Tests:
1. Successful JPEG upload.
2. Successful PNG upload.
3. Successful WEBP upload.
4. Successful PDF upload.
5. Unsupported extension rejection.
6. MIME type spoofing / invalid magic byte signature rejection.
7. Empty file (0 bytes) rejection.
8. File exceeding 10 MB rejection.
9. Unauthenticated upload rejection.
10. Safe handling of unusual filenames and path traversal attempts.
11. User storage isolation verification.
12. Response metadata cleanliness (no absolute local filesystem paths exposed).
"""

import io
import os
import tempfile
import unittest
from fastapi.testclient import TestClient

from app.main import app
from app.services.storage_service import LocalStorageService
import app.api.receipts as receipts_module


# Valid file binary fixtures with proper magic headers
VALID_JPEG_BYTES = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00" + b"\x00" * 50
VALID_PNG_BYTES = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01" + b"\x00" * 50
VALID_WEBP_BYTES = b"RIFF\x24\x00\x00\x00WEBPVP8 \x18\x00\x00\x00" + b"\x00" * 50
VALID_PDF_BYTES = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF"


class TestReceiptUploadAPI(unittest.TestCase):
    """Test suite for /api/v1/receipts/upload endpoint."""

    @classmethod
    def setUpClass(cls):
        os.environ["ALLOW_DEV_AUTH"] = "true"
        cls.client = TestClient(app)
        cls.auth_headers_user_a = {"Authorization": "Bearer dev-user_receipt_a"}
        cls.auth_headers_user_b = {"Authorization": "Bearer dev-user_receipt_b"}

    def setUp(self):
        # Create a clean temporary directory for each test
        self.temp_dir = tempfile.TemporaryDirectory()
        self.test_storage = LocalStorageService(base_dir=self.temp_dir.name)
        self._orig_storage = receipts_module.storage_service
        receipts_module.storage_service = self.test_storage

    def tearDown(self):
        receipts_module.storage_service = self._orig_storage
        self.temp_dir.cleanup()

    def test_successful_jpeg_upload(self):
        """Verify successful upload of a valid JPEG receipt image."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("grocery_receipt.jpg", io.BytesIO(VALID_JPEG_BYTES), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertIn("upload_id", data)
        self.assertEqual(data["content_type"], "image/jpeg")
        self.assertEqual(data["original_filename"], "grocery_receipt.jpg")
        self.assertEqual(data["file_size_bytes"], len(VALID_JPEG_BYTES))
        self.assertEqual(data["status"], "uploaded")
        self.assertTrue(data["storage_ref"].startswith("user_receipt_a/"))
        self.assertTrue(data["storage_ref"].endswith(".jpg"))
        # Ensure absolute filesystem path is not exposed
        self.assertNotIn(self.temp_dir.name, str(data))

    def test_successful_png_upload(self):
        """Verify successful upload of a valid PNG bill image."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("electric_bill.png", io.BytesIO(VALID_PNG_BYTES), "image/png")},
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["content_type"], "image/png")
        self.assertTrue(data["storage_ref"].endswith(".png"))
        self.assertEqual(data["file_size_bytes"], len(VALID_PNG_BYTES))

    def test_successful_webp_upload(self):
        """Verify successful upload of a valid WEBP image."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("supermarket_bill.webp", io.BytesIO(VALID_WEBP_BYTES), "image/webp")},
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["content_type"], "image/webp")
        self.assertTrue(data["storage_ref"].endswith(".webp"))

    def test_successful_pdf_upload(self):
        """Verify successful upload of a valid PDF utility bill."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("k_electric_bill.pdf", io.BytesIO(VALID_PDF_BYTES), "application/pdf")},
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["content_type"], "application/pdf")
        self.assertTrue(data["storage_ref"].endswith(".pdf"))
        self.assertEqual(data["file_size_bytes"], len(VALID_PDF_BYTES))

    def test_unsupported_extension_rejection(self):
        """Verify rejection of files with unsupported extensions (.txt, .exe, .svg)."""
        for bad_ext, fake_bytes in [
            ("notes.txt", b"just some text"),
            ("payload.exe", b"MZ\x90\x00"),
            ("vector.svg", b"<svg></svg>"),
        ]:
            response = self.client.post(
                "/api/v1/receipts/upload",
                headers=self.auth_headers_user_a,
                files={"file": (bad_ext, io.BytesIO(fake_bytes), "application/octet-stream")},
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn("Unsupported file extension", response.json()["detail"])

    def test_mime_spoofing_invalid_signature_rejection(self):
        """Verify rejection when client uploads text or bad bytes disguised with .jpg extension."""
        spoofed_bytes = b"This is plain text pretending to be a JPG image."
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("fake_receipt.jpg", io.BytesIO(spoofed_bytes), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("Invalid file content signature", response.json()["detail"])

    def test_extension_mismatch_signature_rejection(self):
        """Verify rejection when file is a real PDF but extension claims to be .png."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("disguised.png", io.BytesIO(VALID_PDF_BYTES), "image/png")},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("mismatch", response.json()["detail"].lower())

    def test_empty_file_rejection(self):
        """Verify rejection of 0-byte uploaded files."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("empty.jpg", io.BytesIO(b""), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("empty", response.json()["detail"].lower())

    def test_file_exceeding_max_size_rejection(self):
        """Verify rejection of files exceeding the 10 MB limit."""
        # 10 MB + 1 KB
        oversized_bytes = VALID_JPEG_BYTES + b"\x00" * (10 * 1024 * 1024 + 1024)
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("huge_receipt.jpg", io.BytesIO(oversized_bytes), "image/jpeg")},
        )
        self.assertIn(response.status_code, [400, 413])
        self.assertIn("exceeds", response.json()["detail"].lower())

    def test_unauthenticated_upload_rejection(self):
        """Verify 401 Unauthorized when no Authorization header is provided."""
        response = self.client.post(
            "/api/v1/receipts/upload",
            files={"file": ("receipt.jpg", io.BytesIO(VALID_JPEG_BYTES), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 401)

    def test_path_traversal_filename_sanitization(self):
        """Verify that malicious paths in filename (e.g. ../../etc/passwd.jpg) are sanitized."""
        malicious_filename = "../../../../../etc/passwd.jpg"
        response = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": (malicious_filename, io.BytesIO(VALID_JPEG_BYTES), "image/jpeg")},
        )
        self.assertEqual(response.status_code, 201)
        data = response.json()
        self.assertEqual(data["original_filename"], "passwd.jpg")
        # Stored filename must be a clean UUID, not the malicious traversal
        self.assertNotIn("..", data["storage_ref"])
        self.assertTrue(data["storage_ref"].startswith("user_receipt_a/"))

    def test_user_storage_isolation(self):
        """Verify that files stored for User A cannot be accessed via User B's context."""
        # Upload as User A
        res_a = self.client.post(
            "/api/v1/receipts/upload",
            headers=self.auth_headers_user_a,
            files={"file": ("receipt_a.jpg", io.BytesIO(VALID_JPEG_BYTES), "image/jpeg")},
        )
        self.assertEqual(res_a.status_code, 201)
        ref_a = res_a.json()["storage_ref"]

        # User A can retrieve it
        content_a = self.test_storage.get_file(ref_a, user_id="user_receipt_a")
        self.assertIsNotNone(content_a)
        self.assertEqual(content_a, VALID_JPEG_BYTES)

        # User B cannot retrieve User A's file
        content_b = self.test_storage.get_file(ref_a, user_id="user_receipt_b")
        self.assertIsNone(content_b)

        # User B cannot delete User A's file
        delete_b = self.test_storage.delete_file(ref_a, user_id="user_receipt_b")
        self.assertFalse(delete_b)

        # File still exists for User A
        self.assertIsNotNone(self.test_storage.get_file(ref_a, user_id="user_receipt_a"))


if __name__ == "__main__":
    unittest.main(verbosity=2)
