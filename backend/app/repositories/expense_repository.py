"""Expense Repository for Firestore CRUD operations."""

import logging
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from google.cloud import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

from app.models.expense import Expense, ExpenseCreate, ExpenseUpdate, ExpenseCategory
from app.core.currency import pkr_to_paisa, paisa_to_pkr_float
from app.services.db_service import get_db

logger = logging.getLogger("kharcha.repositories.expense")
COLLECTION_NAME = "expenses"
CONFIRMATIONS_COLLECTION = "receipt_confirmations"


class ReceiptAlreadyConfirmedError(Exception):
    """Raised when an upload has already been confirmed and an expense created."""
    pass


class ExpenseRepository:
    def __init__(self):
        self._db = None

    @property
    def db(self):
        if self._db is None:
            self._db = get_db()
        return self._db

    @property
    def collection(self):
        return self.db.collection(COLLECTION_NAME)

    @property
    def confirmations_collection(self):
        return self.db.collection(CONFIRMATIONS_COLLECTION)

    def create_expense(self, expense_in: ExpenseCreate) -> Expense:
        """Create a new expense document in Firestore with integer paisa precision."""
        expense_id = str(uuid.uuid4())
        doc_ref = self.collection.document(expense_id)

        now = datetime.now(timezone.utc)
        data = expense_in.model_dump()
        data["category"] = expense_in.category.value
        data["payment_method"] = expense_in.payment_method.value
        data["source"] = expense_in.source.value
        data["expense_id"] = expense_id
        data["created_at"] = now
        data["updated_at"] = now
        
        # Ensure integer amount_paisa is explicitly populated
        if "amount_paisa" not in data or data["amount_paisa"] is None:
            data["amount_paisa"] = pkr_to_paisa(expense_in.amount, allow_zero=False)
        data["amount"] = paisa_to_pkr_float(data["amount_paisa"])

        # Ensure line items have integer price_paisa populated
        processed_items = []
        for item in expense_in.items:
            item_dict = item.model_dump()
            if "price_paisa" not in item_dict or item_dict["price_paisa"] is None:
                item_dict["price_paisa"] = pkr_to_paisa(item.price, allow_zero=True)
            item_dict["price"] = paisa_to_pkr_float(item_dict["price_paisa"])
            processed_items.append(item_dict)
        data["items"] = processed_items

        doc_ref.set(data)
        logger.info(f"Created expense '{expense_id}' for user '{expense_in.user_id}' with amount_paisa={data['amount_paisa']}")
        return Expense(**data)

    def get_expense(self, expense_id: str, user_id: Optional[str] = None) -> Optional[Expense]:
        """Retrieve an expense by ID, strictly enforcing user ownership when user_id is provided."""
        doc = self.collection.document(expense_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        if user_id is not None and data.get("user_id") != user_id:
            logger.warning(f"Unauthorized access attempt for expense '{expense_id}' by user '{user_id}' (owner: '{data.get('user_id')}')")
            return None
        return Expense(**data)

    def list_expenses(
        self,
        user_id: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        category: Optional[ExpenseCategory] = None,
        limit: int = 50,
    ) -> List[Expense]:
        """List expenses for a user with optional date range and category filtering."""
        query = self.collection.where(filter=FieldFilter("user_id", "==", user_id))

        try:
            docs = query.limit(limit * 2 if (start_date or end_date or category) else limit).stream()
            results: List[Expense] = []

            for doc in docs:
                data = doc.to_dict()
                expense_date = data.get("expense_date")
                if isinstance(expense_date, str):
                    expense_date = datetime.fromisoformat(expense_date.replace("Z", "+00:00"))

                if start_date and expense_date:
                    if expense_date.tzinfo is not None and start_date.tzinfo is None:
                        start_date = start_date.replace(tzinfo=expense_date.tzinfo)
                    if expense_date < start_date:
                        continue

                if end_date and expense_date:
                    if expense_date.tzinfo is not None and end_date.tzinfo is None:
                        end_date = end_date.replace(tzinfo=expense_date.tzinfo)
                    if expense_date > end_date:
                        continue

                if category and data.get("category") != category.value:
                    continue

                results.append(Expense(**data))

            results.sort(key=lambda x: x.expense_date, reverse=True)
            return results[:limit]
        except Exception as e:
            logger.error(f"Error querying expenses for user '{user_id}': {e}")
            raise

    def update_expense(
        self,
        expense_id: str,
        expense_in: ExpenseUpdate,
        user_id: str,
    ) -> Optional[Expense]:
        """Update an existing expense owned strictly by user_id with financial precision."""
        doc_ref = self.collection.document(expense_id)
        doc = doc_ref.get()
        if not doc.exists:
            return None

        current_data = doc.to_dict()
        if current_data.get("user_id") != user_id:
            logger.warning(f"Unauthorized update attempt for expense '{expense_id}' by user '{user_id}' (owner: '{current_data.get('user_id')}')")
            return None

        update_dict: Dict[str, Any] = {}
        dump = expense_in.model_dump(exclude_unset=True)
        dump.pop("upload_id", None)  # Prevent altering immutable receipt upload_id

        for k, v in dump.items():
            if v is not None:
                if hasattr(v, "value"):
                    update_dict[k] = v.value
                elif k == "items" and isinstance(v, list):
                    processed_items = []
                    for item in v:
                        item_dict = item.model_dump() if hasattr(item, "model_dump") else dict(item)
                        if "price" in item_dict and ("price_paisa" not in item_dict or item_dict["price_paisa"] is None):
                            item_dict["price_paisa"] = pkr_to_paisa(item_dict["price"], allow_zero=True)
                            item_dict["price"] = paisa_to_pkr_float(item_dict["price_paisa"])
                        processed_items.append(item_dict)
                    update_dict[k] = processed_items
                else:
                    update_dict[k] = v

        # If amount was updated, enforce synchronized amount_paisa
        if "amount" in dump and dump["amount"] is not None:
            update_dict["amount_paisa"] = pkr_to_paisa(dump["amount"], allow_zero=False)
            update_dict["amount"] = paisa_to_pkr_float(update_dict["amount_paisa"])
        elif "amount_paisa" in dump and dump["amount_paisa"] is not None:
            update_dict["amount"] = paisa_to_pkr_float(dump["amount_paisa"])

        if not update_dict:
            return Expense(**current_data)

        update_dict["updated_at"] = datetime.now(timezone.utc)
        doc_ref.update(update_dict)

        updated_doc = doc_ref.get()
        logger.info(f"Updated expense '{expense_id}' for user '{user_id}'")
        return Expense(**updated_doc.to_dict())

    def delete_expense(self, expense_id: str, user_id: str) -> bool:
        """Delete an expense owned strictly by user_id."""
        doc_ref = self.collection.document(expense_id)
        doc = doc_ref.get()
        if not doc.exists:
            return False

        data = doc.to_dict()
        if data.get("user_id") != user_id:
            logger.warning(f"Unauthorized delete attempt for expense '{expense_id}' by user '{user_id}' (owner: '{data.get('user_id')}')")
            return False

        doc_ref.delete()
        logger.info(f"Deleted expense '{expense_id}' for user '{user_id}'")
        return True

    def create_receipt_expense_atomic(
        self,
        expense_in: ExpenseCreate,
        upload_id: str,
    ) -> Expense:
        """Atomically persist an Expense document and create a receipt confirmation marker.

        Uses Firestore transactional isolation:
        1. Checks whether confirmation marker '{user_id}_{upload_id}' exists.
        2. If it exists, raises ReceiptAlreadyConfirmedError (preventing double-confirmation).
        3. Atomically sets both the Expense document and confirmation marker in one atomic commit.

        Args:
            expense_in: Fully validated ExpenseCreate instance with upload_id and user_id.
            upload_id: Originating receipt upload identifier.

        Returns:
            Created Expense model.

        Raises:
            ReceiptAlreadyConfirmedError: If upload has already been confirmed.
            Exception: On transactional or database failures.
        """
        user_id = expense_in.user_id
        clean_upload_id = upload_id.strip()
        marker_id = f"{user_id}_{clean_upload_id}"
        marker_ref = self.confirmations_collection.document(marker_id)

        expense_id = str(uuid.uuid4())
        expense_doc_ref = self.collection.document(expense_id)

        now = datetime.now(timezone.utc)
        expense_data = expense_in.model_dump()
        expense_data["category"] = expense_in.category.value
        expense_data["payment_method"] = expense_in.payment_method.value
        expense_data["source"] = expense_in.source.value
        expense_data["expense_id"] = expense_id
        expense_data["upload_id"] = clean_upload_id
        expense_data["created_at"] = now
        expense_data["updated_at"] = now

        # Ensure synchronized paisa
        if "amount_paisa" not in expense_data or expense_data["amount_paisa"] is None:
            expense_data["amount_paisa"] = pkr_to_paisa(expense_in.amount, allow_zero=False)
        expense_data["amount"] = paisa_to_pkr_float(expense_data["amount_paisa"])

        processed_items = []
        for item in expense_in.items:
            item_dict = item.model_dump()
            if "price_paisa" not in item_dict or item_dict["price_paisa"] is None:
                item_dict["price_paisa"] = pkr_to_paisa(item.price, allow_zero=True)
            item_dict["price"] = paisa_to_pkr_float(item_dict["price_paisa"])
            processed_items.append(item_dict)
        expense_data["items"] = processed_items

        marker_data = {
            "marker_id": marker_id,
            "upload_id": clean_upload_id,
            "user_id": user_id,
            "expense_id": expense_id,
            "confirmed_at": now,
            "total_amount": expense_data["amount"],
            "total_paisa": expense_data["amount_paisa"],
            "items_count": len(processed_items),
        }

        # Execute in a Firestore transaction
        transaction = self.db.transaction()

        @firestore.transactional
        def _atomic_confirm(txn) -> Dict[str, Any]:
            marker_snapshot = marker_ref.get(transaction=txn)
            if marker_snapshot.exists:
                raise ReceiptAlreadyConfirmedError(
                    f"Receipt upload '{clean_upload_id}' has already been confirmed."
                )

            # Stage both writes inside the atomic transaction.
            # txn.set() is used for the expense document (overwrite semantics are acceptable
            # since the expense_id is a fresh UUID4 generated outside this transaction loop).
            txn.set(expense_doc_ref, expense_data)

            # txn.create() is used for the idempotency marker rather than txn.set(), adding
            # a server-side Firestore precondition that the document MUST NOT exist at the
            # moment of transaction commit. This provides defense-in-depth beyond the
            # marker_snapshot.exists check: even if two concurrent transactions both read
            # a non-existent marker, Firestore's optimistic concurrency control guarantees
            # that only one txn.create() can win at commit time. The other transaction
            # will receive an Aborted error and be retried, at which point marker_snapshot
            # will be non-None and the ReceiptAlreadyConfirmedError will abort cleanly.
            txn.create(marker_ref, marker_data)
            return expense_data

        saved_data = _atomic_confirm(transaction)
        logger.info(
            f"Atomically confirmed receipt '{clean_upload_id}' -> Expense '{expense_id}' for user '{user_id}'"
        )
        return Expense(**saved_data)


expense_repo = ExpenseRepository()
