"""Expense Repository for Firestore CRUD operations."""

import logging
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from google.cloud.firestore_v1.base_query import FieldFilter

from app.models.expense import Expense, ExpenseCreate, ExpenseUpdate, ExpenseCategory
from app.services.db_service import get_db

logger = logging.getLogger("kharcha.repositories.expense")
COLLECTION_NAME = "expenses"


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

    def create_expense(self, expense_in: ExpenseCreate) -> Expense:
        """Create a new expense document in Firestore."""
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
        data["items"] = [item.model_dump() for item in expense_in.items]

        doc_ref.set(data)
        logger.info(f"Created expense '{expense_id}' for user '{expense_in.user_id}'")
        return Expense(**data)

    def get_expense(self, expense_id: str, user_id: Optional[str] = None) -> Optional[Expense]:
        """Retrieve an expense by ID, optionally validating ownership."""
        doc = self.collection.document(expense_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        if user_id and data.get("user_id") != user_id:
            logger.warning(f"Unauthorized access attempt for expense '{expense_id}' by user '{user_id}'")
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

        # In Firestore, compound queries with range and order need composite indexes.
        # To ensure reliable execution across developer environments, we fetch scoped
        # records for user_id and apply filter predicates in Python.
        try:
            docs = query.limit(limit * 2 if (start_date or end_date or category) else limit).stream()
            results: List[Expense] = []

            for doc in docs:
                data = doc.to_dict()
                # Parse date
                expense_date = data.get("expense_date")
                if isinstance(expense_date, str):
                    expense_date = datetime.fromisoformat(expense_date.replace("Z", "+00:00"))

                # Filter by start_date
                if start_date and expense_date:
                    if expense_date.tzinfo is not None and start_date.tzinfo is None:
                        start_date = start_date.replace(tzinfo=expense_date.tzinfo)
                    if expense_date < start_date:
                        continue

                # Filter by end_date
                if end_date and expense_date:
                    if expense_date.tzinfo is not None and end_date.tzinfo is None:
                        end_date = end_date.replace(tzinfo=expense_date.tzinfo)
                    if expense_date > end_date:
                        continue

                # Filter by category
                if category and data.get("category") != category.value:
                    continue

                results.append(Expense(**data))

            # Sort by expense_date descending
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
        """Update an existing expense owned by user_id."""
        doc_ref = self.collection.document(expense_id)
        doc = doc_ref.get()
        if not doc.exists:
            return None

        current_data = doc.to_dict()
        if current_data.get("user_id") != user_id:
            logger.warning(f"Unauthorized update attempt for expense '{expense_id}' by user '{user_id}'")
            return None

        update_dict: Dict[str, Any] = {}
        dump = expense_in.model_dump(exclude_unset=True)

        for k, v in dump.items():
            if v is not None:
                if hasattr(v, "value"):
                    update_dict[k] = v.value
                elif k == "items" and isinstance(v, list):
                    update_dict[k] = [
                        item.model_dump() if hasattr(item, "model_dump") else item for item in v
                    ]
                else:
                    update_dict[k] = v

        if not update_dict:
            return Expense(**current_data)

        update_dict["updated_at"] = datetime.utcnow()
        doc_ref.update(update_dict)

        updated_doc = doc_ref.get()
        return Expense(**updated_doc.to_dict())

    def delete_expense(self, expense_id: str, user_id: str) -> bool:
        """Delete an expense owned by user_id."""
        doc_ref = self.collection.document(expense_id)
        doc = doc_ref.get()
        if not doc.exists:
            return False

        data = doc.to_dict()
        if data.get("user_id") != user_id:
            logger.warning(f"Unauthorized delete attempt for expense '{expense_id}' by user '{user_id}'")
            return False

        doc_ref.delete()
        logger.info(f"Deleted expense '{expense_id}' for user '{user_id}'")
        return True


expense_repo = ExpenseRepository()
