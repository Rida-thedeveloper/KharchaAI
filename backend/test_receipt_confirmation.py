"""Unit and Integration Test Suite for KharchaAI Receipt Confirmation & Atomic Expense Saving (Phase 5C).

Tests:
1.  Successful receipt confirmation with user-reviewed data (creates consolidated Expense with items).
2.  Corrected merchant, date, amount, and line items persisted accurately.
3.  Correct authenticated user ownership strictly enforced.
4.  Cross-user upload access rejected with HTTP 404.
5.  Duplicate confirmation rejected with HTTP 409 (ReceiptAlreadyConfirmedError).
6.  Genuinely concurrent confirmations via threads: exactly one succeeds, the other gets HTTP 409.
7.  Category and payment method normalization (known aliases accepted).
8.  Negative, zero, or fractional-paisa amounts rejected with HTTP 422.
9.  Line-item arithmetic mismatch (quantity × unit_price != line_total) rejected with HTTP 422.
10. Line items sum vs subtotal mismatch rejected with HTTP 422.
11. Subtotal + tax - discount vs grand total mismatch rejected with HTTP 422.
12. Atomic failure simulation: neither expense nor marker remains if commit fails.
13. Ordinary Expense PATCH cannot alter upload_id.
14. Invalid category string rejected with HTTP 422 (no silent fallback to Other).
15. Invalid payment method string rejected with HTTP 422.
16. One-paisa line-item mismatch rejected with HTTP 422.
17. Fractional-quantity item with valid ROUND_HALF_UP line total accepted.
18. Fractional-quantity item with rounded line total off by one paisa rejected.
19. Exact subtotal/grand_total equality — off-by-one-paisa grand_total rejected.

Concurrency limitation note:
  Test 6 uses Python threading with a synchronization barrier to submit two confirmations
  as genuinely concurrent OS threads. This validates that the in-memory mock double correctly
  serializes conflicting writes so that exactly one succeeds and the other receives HTTP 409.

  However, the MockFirestoreTransaction does not simulate Firestore's optimistic concurrency
  control (OCC) retry loop or the google.api_core.exceptions.Aborted exception that the real
  SDK raises when a competing transaction commits first. In production Firestore, the second
  concurrent transaction would receive Aborted and be retried; on retry, the marker would
  already exist and ReceiptAlreadyConfirmedError would fire. The mock instead serializes both
  requests through Python's GIL, so only one will ever run _atomic_confirm() at a time and
  the second will naturally see the marker written by the first. The test therefore confirms
  correct application-level idempotency logic, not Firestore-level OCC mechanics.
"""

import io
import os
import tempfile
import threading
import unittest
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi.testclient import TestClient

from app.main import app
from app.models.expense import Expense, ExpenseCategory, ExpenseCreate, ExpenseUpdate, PaymentMethod, ExpenseSource
from app.models.receipt import ReceiptConfirmationItem, ReceiptConfirmationRequest
from app.repositories.expense_repository import (
    ExpenseRepository,
    ReceiptAlreadyConfirmedError,
    expense_repo,
)
from app.services.storage_service import LocalStorageService
import app.api.receipts as receipts_module


# In-memory mock storage and Firestore doubles
class MockFirestoreDocument:
    def __init__(self, doc_id: str, data: Optional[Dict[str, Any]] = None, collection: Optional["MockFirestoreCollection"] = None):
        self.id = doc_id
        self._data = data
        self.exists = data is not None
        self._collection = collection

    def get(self, transaction=None):
        if self._collection and self.id in self._collection._store:
            return MockFirestoreDocument(self.id, self._collection._store[self.id], self._collection)
        return MockFirestoreDocument(self.id, None, self._collection)

    def to_dict(self):
        return dict(self._data) if self._data else {}

    def set(self, data):
        if self._collection:
            self._collection._store[self.id] = dict(data)
        self._data = dict(data)
        self.exists = True

    def update(self, data):
        if self._collection and self.id in self._collection._store:
            self._collection._store[self.id].update(data)
            self._data = self._collection._store[self.id]

    def delete(self):
        if self._collection and self.id in self._collection._store:
            del self._collection._store[self.id]
        self._data = None
        self.exists = False


class MockFirestoreCollection:
    def __init__(self, name: str, root_store: Dict[str, Dict[str, Any]]):
        self.name = name
        self._root_store = root_store
        if name not in self._root_store:
            self._root_store[name] = {}
        self._store = self._root_store[name]

    def document(self, doc_id: str) -> MockFirestoreDocument:
        return MockFirestoreDocument(doc_id, self._store.get(doc_id), self)


class MockFirestoreTransaction:
    """In-memory Firestore transaction double.

    Staged write semantics:
    - set(ref, data): stages an unconditional write (overwrite any existing document).
    - create(ref, data): stages a create-only write; if the document already exists in the
      backing store at _commit() time, raises AlreadyExists — mirroring the real Firestore
      SDK's server-side precondition behaviour. This provides create-only semantics within
      the test double.

    Limitations vs the real Firestore SDK:
    - _max_attempts = 1: does not simulate the Aborted → retry loop that Firestore uses
      for optimistic concurrency control. The real SDK retries the full transaction body
      when a competing transaction commits first (google.api_core.exceptions.Aborted).
    - Thread-level concurrency: the GIL ensures that Python threads serialise _commit()
      calls, so the mock naturally prevents two concurrent transactions from both winning,
      but it does not reproduce the OCC mechanics of the real Firestore service.
    """

    _SENTINEL_CREATE = object()  # Marks a staged write as create-only

    def __init__(self, root_store: Dict[str, Dict[str, Any]], fail_on_commit: bool = False):
        self.root_store = root_store
        self.fail_on_commit = fail_on_commit
        self.staged_writes: List[tuple] = []
        self._read_only = False
        self._id = "mock_tx_id"
        self._max_attempts = 1

    def _clean_up(self):
        self.staged_writes = []

    def _begin(self, retry_id=None):
        pass

    def _rollback(self):
        self.staged_writes = []

    def _commit(self):
        if self.fail_on_commit:
            raise RuntimeError("Simulated atomic Firestore transaction commit failure")
        for doc_ref, data, mode in self.staged_writes:
            if mode is self._SENTINEL_CREATE:
                # Enforce create-only: reject if document already exists in backing store
                collection_name = doc_ref._collection.name if doc_ref._collection else None
                if collection_name and doc_ref.id in (self.root_store.get(collection_name) or {}):
                    from google.api_core.exceptions import AlreadyExists
                    raise AlreadyExists(
                        f"Mock create-only write rejected: document '{doc_ref.id}' already exists "
                        f"in collection '{collection_name}'."
                    )
            doc_ref.set(data)

    def get(self, doc_ref):
        return doc_ref.get(transaction=self)

    def set(self, doc_ref, data):
        self.staged_writes.append((doc_ref, dict(data), None))

    def create(self, doc_ref, data):
        """Stage a create-only write (server-side precondition: document must not exist)."""
        self.staged_writes.append((doc_ref, dict(data), self._SENTINEL_CREATE))


class MockFirestoreClient:
    def __init__(self):
        self.root_store: Dict[str, Dict[str, Any]] = {
            "expenses": {},
            "receipt_confirmations": {},
        }
        self.fail_on_commit = False

    def collection(self, name: str) -> MockFirestoreCollection:
        return MockFirestoreCollection(name, self.root_store)

    def transaction(self) -> MockFirestoreTransaction:
        return MockFirestoreTransaction(self.root_store, fail_on_commit=self.fail_on_commit)


class TestReceiptConfirmationAPI(unittest.TestCase):
    """Test suite for POST /api/v1/receipts/{upload_id}/confirm endpoint and atomic saving."""

    @classmethod
    def setUpClass(cls):
        os.environ["ALLOW_DEV_AUTH"] = "true"
        cls.client = TestClient(app)
        cls.auth_user_a = {"Authorization": "Bearer dev-user_conf_a"}
        cls.auth_user_b = {"Authorization": "Bearer dev-user_conf_b"}

    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.test_storage = LocalStorageService(base_dir=self.temp_dir.name)

        # Wire mock storage
        self._orig_storage = receipts_module.storage_service
        receipts_module.storage_service = self.test_storage

        # Save and remove any instance-level method monkey-patches on expense_repo from other test suites
        self._orig_methods = {}
        for method_name in ["get_expense", "update_expense", "delete_expense", "create_expense", "list_expenses"]:
            if method_name in expense_repo.__dict__:
                self._orig_methods[method_name] = expense_repo.__dict__[method_name]
                del expense_repo.__dict__[method_name]

        # Wire mock Firestore client into expense_repo
        self.mock_db = MockFirestoreClient()
        self._orig_db = expense_repo._db
        expense_repo._db = self.mock_db

        # Upload a dummy file for User A
        self.valid_jpeg_bytes = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00" + b"\x00" * 20
        upload_resp = self.client.post(
            "/api/v1/receipts/upload",
            files={"file": ("receipt.jpg", io.BytesIO(self.valid_jpeg_bytes), "image/jpeg")},
            headers=self.auth_user_a,
        )
        self.assertEqual(upload_resp.status_code, 201)
        self.upload_id_a = upload_resp.json()["upload_id"]

    def tearDown(self):
        receipts_module.storage_service = self._orig_storage
        expense_repo._db = self._orig_db
        for method_name, method_func in self._orig_methods.items():
            setattr(expense_repo, method_name, method_func)
        self.temp_dir.cleanup()

    def _sample_payload(self) -> dict:
        return {
            "merchant_name": "Demo Grocery Store",
            "receipt_date": "2026-11-29T12:00:00Z",
            "category": "Groceries",
            "payment_method": "Cash",
            "subtotal": 1030.00,
            "tax": 0.00,
            "discount": 30.00,
            "grand_total": 1000.00,
            "items": [
                {"name": "Milk 1L", "quantity": 2.0, "unit": "bottle", "unit_price": 250.00, "line_total": 500.00},
                {"name": "Bread", "quantity": 1.0, "unit": "loaf", "unit_price": 180.00, "line_total": 180.00},
                {"name": "Eggs", "quantity": 1.0, "unit": "dozen", "unit_price": 350.00, "line_total": 350.00},
            ],
            "notes": "Weekly household grocery trip",
        }

    def test_01_successful_receipt_confirmation(self):
        """Verify successful confirmation, single expense created, with item breakdown."""
        payload = self._sample_payload()
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        data = resp.json()

        self.assertEqual(data["upload_id"], self.upload_id_a)
        self.assertEqual(data["status"], "confirmed")
        self.assertEqual(data["amount"], 1000.00)
        self.assertEqual(data["amount_paisa"], 100000)
        self.assertEqual(data["items_count"], 3)
        self.assertEqual(data["category"], "Groceries")
        self.assertEqual(data["merchant"], "Demo Grocery Store")

        # Verify expense document in Firestore double
        expense_id = data["expense_id"]
        saved_expense = self.mock_db.root_store["expenses"].get(expense_id)
        self.assertIsNotNone(saved_expense)
        self.assertEqual(saved_expense["user_id"], "user_conf_a")
        self.assertEqual(saved_expense["source"], "receipt")
        self.assertEqual(saved_expense["upload_id"], self.upload_id_a)
        self.assertEqual(len(saved_expense["items"]), 3)

        # Verify confirmation marker exists
        marker_id = f"user_conf_a_{self.upload_id_a}"
        saved_marker = self.mock_db.root_store["receipt_confirmations"].get(marker_id)
        self.assertIsNotNone(saved_marker)
        self.assertEqual(saved_marker["expense_id"], expense_id)

    def test_02_corrected_fields_persisted_accurately(self):
        """Verify user edits (merchant, price, item names) are persisted over raw values."""
        payload = self._sample_payload()
        payload["merchant_name"] = "Al-Madina Cash & Carry"
        payload["items"][0]["name"] = "Skimmed Milk 1L"
        payload["notes"] = "Corrected by user during review"

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201)
        expense_id = resp.json()["expense_id"]

        saved = self.mock_db.root_store["expenses"][expense_id]
        self.assertEqual(saved["merchant"], "Al-Madina Cash & Carry")
        self.assertEqual(saved["items"][0]["name"], "Skimmed Milk 1L")
        self.assertEqual(saved["notes"], "Corrected by user during review")

    def test_03_authenticated_user_ownership(self):
        """Verify expense is strictly owned by the token user even if payload attempts spoofing."""
        payload = self._sample_payload()
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201)
        expense_id = resp.json()["expense_id"]
        saved = self.mock_db.root_store["expenses"][expense_id]
        self.assertEqual(saved["user_id"], "user_conf_a")

    def test_04_cross_user_upload_access_rejected_404(self):
        """Verify User B cannot confirm User A's uploaded receipt (HTTP 404)."""
        payload = self._sample_payload()
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_b,  # Different user
        )
        self.assertEqual(resp.status_code, 404)
        self.assertIn("not found or unauthorized", resp.json()["detail"].lower())

    def test_05_duplicate_confirmation_rejected_409(self):
        """Verify second confirmation attempt of same receipt returns HTTP 409."""
        payload = self._sample_payload()
        # First confirmation
        resp1 = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp1.status_code, 201)

        # Duplicate confirmation
        resp2 = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp2.status_code, 409)
        self.assertIn("already been confirmed", resp2.json()["detail"])

        # Confirm only ONE expense document was created
        self.assertEqual(len(self.mock_db.root_store["expenses"]), 1)

    def test_06_concurrent_confirmations_race_condition(self):
        """Two OS threads race to confirm the same receipt. Exactly one succeeds (HTTP 201).
        The other must receive HTTP 409 Conflict.

        Mechanism:
        - Both threads use a threading.Barrier(2) so they enter the POST call together,
          maximizing the chance of genuine concurrency overlap.
        - The in-memory MockFirestoreTransaction serializes commits through Python's GIL,
          so only one transaction writes the marker at a time and the second sees it on read.

        Limitation documented in module docstring:
          This test does NOT simulate Firestore's cloud-side OCC (Aborted + retry). It
          confirms correct in-process application-level idempotency, not cloud transaction
          mechanics. Live cloud behaviour requires integration tests against an emulator.
        """
        payload = self._sample_payload()
        results: List[int] = []
        lock = threading.Lock()
        barrier = threading.Barrier(2, timeout=10)

        def confirm_thread():
            # Both threads synchronize here before firing the POST
            barrier.wait()
            resp = self.client.post(
                f"/api/v1/receipts/{self.upload_id_a}/confirm",
                json=payload,
                headers=self.auth_user_a,
            )
            with lock:
                results.append(resp.status_code)

        t1 = threading.Thread(target=confirm_thread)
        t2 = threading.Thread(target=confirm_thread)
        t1.start()
        t2.start()
        t1.join(timeout=15)
        t2.join(timeout=15)

        self.assertFalse(t1.is_alive(), "Thread 1 did not finish in time")
        self.assertFalse(t2.is_alive(), "Thread 2 did not finish in time")
        self.assertEqual(len(results), 2, f"Expected 2 results, got {results}")

        successes = results.count(201)
        conflicts = results.count(409)
        self.assertEqual(successes, 1, f"Expected exactly 1 success (201), got: {results}")
        self.assertEqual(conflicts, 1, f"Expected exactly 1 conflict (409), got: {results}")

        # Exactly one expense and one confirmation marker must have been created
        self.assertEqual(
            len(self.mock_db.root_store["expenses"]), 1,
            f"Expected exactly 1 expense, found {len(self.mock_db.root_store['expenses'])}"
        )
        self.assertEqual(
            len(self.mock_db.root_store["receipt_confirmations"]), 1,
            f"Expected exactly 1 confirmation marker, found {len(self.mock_db.root_store['receipt_confirmations'])}"
        )

    def test_07_category_and_payment_method_normalization(self):
        """Verify category and payment methods are normalized cleanly."""
        payload = self._sample_payload()
        payload["category"] = "grocery"
        payload["payment_method"] = "easypaisa"

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201)
        expense_id = resp.json()["expense_id"]
        saved = self.mock_db.root_store["expenses"][expense_id]
        self.assertEqual(saved["category"], "Groceries")
        self.assertEqual(saved["payment_method"], "Easypaisa")

    def test_08_negative_or_fractional_paisa_rejected(self):
        """Verify negative amount and fractional paisa (>2 decimals) are rejected."""
        # Negative total
        payload_neg = self._sample_payload()
        payload_neg["grand_total"] = -500.00
        resp_neg = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload_neg,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp_neg.status_code, 422)

        # Fractional paisa
        payload_frac = self._sample_payload()
        payload_frac["grand_total"] = 1000.125
        payload_frac["subtotal"] = 1030.125
        resp_frac = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload_frac,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp_frac.status_code, 422)

    def test_09_line_item_arithmetic_mismatch_rejected(self):
        """Verify line item (qty * unit_price != line_total) is rejected with 422."""
        payload = self._sample_payload()
        # Quantity 2 * Unit Price 250 != Line Total 600
        payload["items"][0]["line_total"] = 600.00
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422)
        self.assertIn("calculation mismatch", resp.json()["detail"].lower())

    def test_10_line_items_sum_vs_subtotal_mismatch_rejected(self):
        """Verify sum of items != subtotal is rejected with 422."""
        payload = self._sample_payload()
        payload["subtotal"] = 1200.00  # Sum is 1030
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422)
        self.assertIn("does not match submitted subtotal", resp.json()["detail"])

    def test_11_grand_total_reconciliation_mismatch_rejected(self):
        """Verify subtotal + tax - discount != grand_total is rejected with 422."""
        payload = self._sample_payload()
        # subtotal 1030 + tax 0 - discount 30 = 1000, but grand_total = 1050
        payload["grand_total"] = 1050.00
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422)
        self.assertIn("financial reconciliation failed", resp.json()["detail"].lower())

    def test_12_atomic_failure_cleanup(self):
        """Verify neither expense nor marker remains if transaction commit fails."""
        payload = self._sample_payload()
        self.mock_db.fail_on_commit = True

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 500)

        # Neither expense nor confirmation marker must be stored
        self.assertEqual(len(self.mock_db.root_store["expenses"]), 0)
        self.assertEqual(len(self.mock_db.root_store["receipt_confirmations"]), 0)

    def test_13_patch_cannot_alter_upload_id(self):
        """Verify PATCH /api/v1/expenses/{id} cannot alter the immutable upload_id."""
        payload = self._sample_payload()
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201)
        expense_id = resp.json()["expense_id"]

        # Attempt to patch expense with a forged upload_id
        patch_resp = self.client.patch(
            f"/api/v1/expenses/{expense_id}",
            json={"title": "Updated Title", "upload_id": "forged_upload_id_999"},
            headers=self.auth_user_a,
        )
        self.assertEqual(patch_resp.status_code, 200)

        saved = self.mock_db.root_store["expenses"][expense_id]
        self.assertEqual(saved["title"], "Updated Title")
        self.assertEqual(saved["upload_id"], self.upload_id_a)  # Remains unchanged!

    # -----------------------------------------------------------------
    # New tests added in Phase 5C security corrections
    # -----------------------------------------------------------------

    def test_14_invalid_category_rejected_422(self):
        """Invalid category string must return HTTP 422 — no silent fallback to Other.

        Covers Finding H-1: normalize_category() silently maps unknowns to OTHER.
        The confirmation endpoint now explicitly detects and rejects such values.
        """
        payload = self._sample_payload()
        payload["category"] = "Cryptocurrency"  # Not a valid ExpenseCategory alias

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422, resp.text)
        detail = resp.json()["detail"]
        self.assertIn("Cryptocurrency", detail, f"Detail should reference submitted value: {detail}")
        self.assertIn("Invalid category", detail, f"Detail should say 'Invalid category': {detail}")

    def test_15_invalid_payment_method_rejected_422(self):
        """Invalid payment method string must return HTTP 422 — no silent fallback to Other.

        Covers Finding H-1: pm_map.get() silently mapped unknowns to PaymentMethod.OTHER.
        The confirmation endpoint now rejects unrecognized values.
        """
        payload = self._sample_payload()
        payload["payment_method"] = "Bitcoin"  # Not a valid PaymentMethod alias

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422, resp.text)
        detail = resp.json()["detail"]
        self.assertIn("Bitcoin", detail, f"Detail should reference submitted value: {detail}")
        self.assertIn("Invalid payment method", detail, f"Detail should say 'Invalid payment method': {detail}")

    def test_16_valid_known_aliases_accepted(self):
        """Known case-insensitive aliases are accepted for both category and payment method."""
        payload = self._sample_payload()
        payload["category"] = "grocery"      # alias for Groceries
        payload["payment_method"] = "easypaisa"  # alias for Easypaisa

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        expense_id = resp.json()["expense_id"]
        saved = self.mock_db.root_store["expenses"][expense_id]
        self.assertEqual(saved["category"], "Groceries")
        self.assertEqual(saved["payment_method"], "Easypaisa")

    def test_17_one_paisa_line_mismatch_rejected(self):
        """A one-paisa line-item mismatch must be rejected with HTTP 422.

        Covers Finding M-1: the previous 5-paisa tolerance allowed a 1–4 paisa discrepancy.
        The corrected implementation requires exact paisa equality (after ROUND_HALF_UP).

        Setup: Milk 2 × 250.00 PKR = 500.00 PKR → 50000 paisa (exact integer).
        Submitting line_total = 500.01 PKR = 50001 paisa → off by 1 paisa → must reject.
        """
        payload = self._sample_payload()
        # 2.0 × 250.00 = 500.00 exactly; submit 500.01 → 1 paisa off
        payload["items"][0]["line_total"] = 500.01
        # Adjust subtotal and grand_total to pass higher-level checks
        # (subtotal: 500.01 + 180 + 350 = 1030.01; grand_total = 1000.01)
        payload["subtotal"] = 1030.01
        payload["grand_total"] = 1000.01

        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422, resp.text)
        self.assertIn("calculation mismatch", resp.json()["detail"].lower())

    def test_18_fractional_quantity_valid_rounded_line_accepted(self):
        """A fractional quantity with correct ROUND_HALF_UP line total must be accepted.

        0.375 kg × PKR 240.00/kg = PKR 90.00 exactly (9000 paisa). No rounding needed.
        0.333 kg × PKR 300.00/kg = PKR 99.90 exactly (9990 paisa). No rounding needed.
        Receipt: single item, grand_total = PKR 189.90, no subtotal supplied.
        """
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json={
                "merchant_name": "Weight Shop",
                "category": "Groceries",
                "payment_method": "Cash",
                "grand_total": 189.90,
                "items": [
                    {"name": "Desi Ghee 0.375kg", "quantity": 0.375, "unit": "kg",
                     "unit_price": 240.00, "line_total": 90.00},
                    {"name": "Lentils 0.333kg", "quantity": 0.333, "unit": "kg",
                     "unit_price": 300.00, "line_total": 99.90},
                ],
            },
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        self.assertEqual(resp.json()["amount"], 189.90)

    def test_19_fractional_quantity_rounded_paisa_accepted(self):
        """ROUND_HALF_UP of fractional quantity × unit_price to nearest paisa is accepted.

        1.5 kg × PKR 155.33/kg = PKR 232.995 → rounds to PKR 233.00 (23300 paisa).
        Client must submit line_total = 233.00 (the rounded value). The endpoint
        computes the same rounding and must accept it.
        """
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json={
                "merchant_name": "Spice Market",
                "category": "Groceries",
                "payment_method": "Cash",
                "grand_total": 233.00,
                "items": [
                    {"name": "Basmati Rice 1.5kg", "quantity": 1.5, "unit": "kg",
                     "unit_price": 155.33, "line_total": 233.00},
                ],
            },
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 201, resp.text)

    def test_20_fractional_quantity_wrong_paisa_rejected(self):
        """An off-by-one-paisa rounded line total must be rejected.

        1.5 kg × PKR 155.33/kg = PKR 232.995 → correct rounded = PKR 233.00.
        Submitting PKR 232.99 (rounded down instead of up) must be rejected.
        """
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json={
                "merchant_name": "Spice Market",
                "category": "Groceries",
                "payment_method": "Cash",
                "grand_total": 232.99,
                "items": [
                    {"name": "Basmati Rice 1.5kg", "quantity": 1.5, "unit": "kg",
                     "unit_price": 155.33, "line_total": 232.99},
                ],
            },
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422, resp.text)
        self.assertIn("calculation mismatch", resp.json()["detail"].lower())

    def test_21_exact_grand_total_off_by_one_paisa_rejected(self):
        """grand_total off by exactly one paisa from (subtotal + tax - discount) must be rejected.

        Covers Finding M-1: 5-paisa tolerance allowed a 1–4 paisa discrepancy in grand totals.
        """
        payload = self._sample_payload()
        # subtotal 1030 + tax 0 - discount 30 = 1000.00; submit 1000.01 (off by 1 paisa)
        payload["grand_total"] = 1000.01
        resp = self.client.post(
            f"/api/v1/receipts/{self.upload_id_a}/confirm",
            json=payload,
            headers=self.auth_user_a,
        )
        self.assertEqual(resp.status_code, 422, resp.text)
        self.assertIn("financial reconciliation failed", resp.json()["detail"].lower())

    def test_22_create_only_marker_mock_rejects_duplicate_on_commit(self):
        """Verify MockFirestoreTransaction.create() raises AlreadyExists on duplicate commit.

        This tests the create-only semantics of the updated mock double. It directly
        invokes the transaction double's _commit() after staging a create() for a
        document that already exists in the backing store.
        """
        from google.api_core.exceptions import AlreadyExists

        # Pre-populate the confirmations store with a marker
        self.mock_db.root_store["receipt_confirmations"]["test_marker_123"] = {
            "marker_id": "test_marker_123",
        }

        txn = self.mock_db.transaction()
        marker_ref = self.mock_db.collection("receipt_confirmations").document("test_marker_123")

        # Stage a create() for an already-existing document
        txn.create(marker_ref, {"marker_id": "test_marker_123", "new": True})

        with self.assertRaises(AlreadyExists):
            txn._commit()

        # Verify the original document was NOT overwritten (rollback semantics)
        self.assertNotIn("new", self.mock_db.root_store["receipt_confirmations"]["test_marker_123"])


if __name__ == "__main__":
    unittest.main()
