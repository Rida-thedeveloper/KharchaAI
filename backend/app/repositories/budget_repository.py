"""Budget Repository for Firestore CRUD operations."""

import logging
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from google.cloud.firestore_v1.base_query import FieldFilter
from app.models.budget import Budget, BudgetCreate, BudgetUpdate
from app.core.currency import pkr_to_paisa, paisa_to_pkr_float
from app.services.db_service import get_db

logger = logging.getLogger("kharcha.repositories.budget")
COLLECTION_NAME = "budgets"


class BudgetRepository:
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

    def _generate_doc_id(self, user_id: str, category: str, month: int, year: int) -> str:
        """Deterministic budget ID to enforce unique budget per category per month."""
        clean_cat = category.strip().lower().replace(" ", "_")
        return f"{user_id}_{clean_cat}_{year}_{month}"

    def create_or_update_budget(self, budget_in: BudgetCreate) -> Budget:
        """Create or update a monthly budget for a user and category with integer paisa."""
        doc_id = self._generate_doc_id(
            user_id=budget_in.user_id,
            category=budget_in.category,
            month=budget_in.month,
            year=budget_in.year,
        )
        doc_ref = self.collection.document(doc_id)
        existing = doc_ref.get()

        now = datetime.now(timezone.utc)
        data = budget_in.model_dump()
        data["budget_id"] = doc_id
        data["updated_at"] = now

        # Ensure integer monthly_limit_paisa
        if "monthly_limit_paisa" not in data or data["monthly_limit_paisa"] is None:
            data["monthly_limit_paisa"] = pkr_to_paisa(budget_in.monthly_limit, allow_zero=False)
        data["monthly_limit"] = paisa_to_pkr_float(data["monthly_limit_paisa"])

        if existing.exists:
            existing_data = existing.to_dict()
            # Double check ownership on existing
            if existing_data.get("user_id") != budget_in.user_id:
                raise PermissionError(f"Unauthorized update to budget '{doc_id}' for user '{budget_in.user_id}'")
            data["created_at"] = existing_data.get("created_at", now)
            doc_ref.set(data)
            logger.info(f"Updated budget '{doc_id}' with monthly_limit_paisa={data['monthly_limit_paisa']}")
        else:
            data["created_at"] = now
            doc_ref.set(data)
            logger.info(f"Created budget '{doc_id}' with monthly_limit_paisa={data['monthly_limit_paisa']}")

        return Budget(**data)

    def get_budget(self, budget_id: str, user_id: Optional[str] = None) -> Optional[Budget]:
        """Retrieve a budget by ID, optionally validating ownership."""
        doc = self.collection.document(budget_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        if user_id is not None and data.get("user_id") != user_id:
            logger.warning(f"Unauthorized access to budget '{budget_id}' by user '{user_id}' (owner: '{data.get('user_id')}')")
            return None
        return Budget(**data)

    def get_category_budget(
        self, user_id: str, category: str, month: int, year: int
    ) -> Optional[Budget]:
        """Retrieve a category's budget for a specific month and year."""
        doc_id = self._generate_doc_id(user_id, category, month, year)
        return self.get_budget(doc_id, user_id=user_id)

    def list_budgets(
        self, user_id: str, month: Optional[int] = None, year: Optional[int] = None
    ) -> List[Budget]:
        """List budgets for a user, optionally filtered by month and year."""
        query = self.collection.where(filter=FieldFilter("user_id", "==", user_id))
        if month is not None:
            query = query.where(filter=FieldFilter("month", "==", month))
        if year is not None:
            query = query.where(filter=FieldFilter("year", "==", year))

        docs = query.stream()
        results = [Budget(**doc.to_dict()) for doc in docs]
        results.sort(key=lambda b: b.category)
        return results

    def delete_budget(self, budget_id: str, user_id: str) -> bool:
        """Delete a budget owned strictly by user_id."""
        doc_ref = self.collection.document(budget_id)
        doc = doc_ref.get()
        if not doc.exists:
            return False

        data = doc.to_dict()
        if data.get("user_id") != user_id:
            logger.warning(f"Unauthorized delete attempt for budget '{budget_id}' by user '{user_id}' (owner: '{data.get('user_id')}')")
            return False

        doc_ref.delete()
        logger.info(f"Deleted budget '{budget_id}' for user '{user_id}'")
        return True


budget_repo = BudgetRepository()
