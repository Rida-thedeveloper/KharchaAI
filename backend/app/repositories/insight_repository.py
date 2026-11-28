"""Insight Repository for Firestore CRUD operations."""

import logging
import uuid
from datetime import datetime, timezone
from typing import Optional, List, Dict, Any

from google.cloud.firestore_v1.base_query import FieldFilter
from app.models.insight import Insight, InsightCreate, InsightStatus
from app.services.db_service import get_db

logger = logging.getLogger("kharcha.repositories.insight")
COLLECTION_NAME = "insights"


class InsightRepository:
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

    def create_insight(self, insight_in: InsightCreate) -> Insight:
        """Create a new financial insight record in Firestore."""
        insight_id = str(uuid.uuid4())
        doc_ref = self.collection.document(insight_id)

        now = datetime.now(timezone.utc)
        data = insight_in.model_dump()
        data["insight_id"] = insight_id
        data["insight_type"] = insight_in.insight_type.value
        data["status"] = insight_in.status.value
        data["created_at"] = now

        doc_ref.set(data)
        logger.info(f"Created insight '{insight_id}' for user '{insight_in.user_id}'")
        return Insight(**data)

    def get_insight(self, insight_id: str, user_id: Optional[str] = None) -> Optional[Insight]:
        """Retrieve insight by ID, checking user ownership if user_id is provided."""
        doc = self.collection.document(insight_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        if user_id is not None and data.get("user_id") != user_id:
            logger.warning(f"Unauthorized access to insight '{insight_id}' by user '{user_id}' (owner: '{data.get('user_id')}')")
            return None
        return Insight(**data)

    def list_insights(
        self,
        user_id: str,
        status: Optional[InsightStatus] = None,
        limit: int = 20,
    ) -> List[Insight]:
        """List financial insights for a user, optionally filtered by status."""
        query = self.collection.where(filter=FieldFilter("user_id", "==", user_id))
        if status is not None:
            query = query.where(filter=FieldFilter("status", "==", status.value))

        docs = query.limit(limit).stream()
        results = [Insight(**doc.to_dict()) for doc in docs]
        results.sort(key=lambda x: x.created_at, reverse=True)
        return results

    def update_insight_status(
        self, insight_id: str, status: InsightStatus, user_id: str
    ) -> Optional[Insight]:
        """Update status of an insight owned strictly by user_id."""
        doc_ref = self.collection.document(insight_id)
        doc = doc_ref.get()
        if not doc.exists:
            return None

        current = doc.to_dict()
        if current.get("user_id") != user_id:
            logger.warning(f"Unauthorized update to insight '{insight_id}' by user '{user_id}' (owner: '{current.get('user_id')}')")
            return None

        doc_ref.update({"status": status.value})
        updated = doc_ref.get()
        logger.info(f"Updated insight '{insight_id}' status to '{status.value}' for user '{user_id}'")
        return Insight(**updated.to_dict())

    def delete_insight(self, insight_id: str, user_id: str) -> bool:
        """Delete an insight owned strictly by user_id."""
        doc_ref = self.collection.document(insight_id)
        doc = doc_ref.get()
        if not doc.exists:
            return False

        current = doc.to_dict()
        if current.get("user_id") != user_id:
            logger.warning(f"Unauthorized delete of insight '{insight_id}' by user '{user_id}' (owner: '{current.get('user_id')}')")
            return False

        doc_ref.delete()
        logger.info(f"Deleted insight '{insight_id}' for user '{user_id}'")
        return True


insight_repo = InsightRepository()
