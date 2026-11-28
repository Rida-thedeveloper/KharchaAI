"""Grocery Repository for Firestore CRUD operations."""

import logging
import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any

from google.cloud.firestore_v1.base_query import FieldFilter
from app.models.grocery import GroceryItem, GroceryItemCreate, GroceryItemUpdate
from app.services.db_service import get_db

logger = logging.getLogger("kharcha.repositories.grocery")
COLLECTION_NAME = "grocery_items"


class GroceryRepository:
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

    def add_grocery_item(self, item_in: GroceryItemCreate) -> GroceryItem:
        """Add a grocery item to Firestore."""
        item_id = str(uuid.uuid4())
        doc_ref = self.collection.document(item_id)

        now = datetime.utcnow()
        data = item_in.model_dump()
        data["item_id"] = item_id
        data["created_at"] = now
        data["updated_at"] = now

        doc_ref.set(data)
        logger.info(f"Added grocery item '{item_id}' for user '{item_in.user_id}'")
        return GroceryItem(**data)

    def get_grocery_item(self, item_id: str, user_id: Optional[str] = None) -> Optional[GroceryItem]:
        """Retrieve grocery item by ID."""
        doc = self.collection.document(item_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        if user_id and data.get("user_id") != user_id:
            logger.warning(f"Unauthorized access to grocery item '{item_id}' by user '{user_id}'")
            return None
        return GroceryItem(**data)

    def list_grocery_items(
        self,
        user_id: str,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        limit: int = 50,
    ) -> List[GroceryItem]:
        """List grocery items for a user with optional purchase date filtering."""
        query = self.collection.where(filter=FieldFilter("user_id", "==", user_id))
        docs = query.limit(limit * 2 if (start_date or end_date) else limit).stream()
        results: List[GroceryItem] = []

        for doc in docs:
            data = doc.to_dict()
            p_date = data.get("purchase_date")
            if isinstance(p_date, str):
                p_date = datetime.fromisoformat(p_date.replace("Z", "+00:00"))

            if start_date and p_date:
                if p_date.tzinfo is not None and start_date.tzinfo is None:
                    start_date = start_date.replace(tzinfo=p_date.tzinfo)
                if p_date < start_date:
                    continue

            if end_date and p_date:
                if p_date.tzinfo is not None and end_date.tzinfo is None:
                    end_date = end_date.replace(tzinfo=p_date.tzinfo)
                if p_date > end_date:
                    continue

            results.append(GroceryItem(**data))

        results.sort(key=lambda g: g.purchase_date, reverse=True)
        return results[:limit]

    def update_grocery_item(
        self, item_id: str, item_in: GroceryItemUpdate, user_id: str
    ) -> Optional[GroceryItem]:
        """Update an existing grocery item."""
        doc_ref = self.collection.document(item_id)
        doc = doc_ref.get()
        if not doc.exists:
            return None

        current = doc.to_dict()
        if current.get("user_id") != user_id:
            logger.warning(f"Unauthorized update to grocery item '{item_id}' by user '{user_id}'")
            return None

        update_dict: Dict[str, Any] = {
            k: v for k, v in item_in.model_dump(exclude_unset=True).items() if v is not None
        }
        if not update_dict:
            return GroceryItem(**current)

        update_dict["updated_at"] = datetime.utcnow()
        doc_ref.update(update_dict)

        updated_doc = doc_ref.get()
        return GroceryItem(**updated_doc.to_dict())

    def delete_grocery_item(self, item_id: str, user_id: str) -> bool:
        """Delete a grocery item owned by user_id."""
        doc_ref = self.collection.document(item_id)
        doc = doc_ref.get()
        if not doc.exists:
            return False

        current = doc.to_dict()
        if current.get("user_id") != user_id:
            logger.warning(f"Unauthorized delete of grocery item '{item_id}' by user '{user_id}'")
            return False

        doc_ref.delete()
        logger.info(f"Deleted grocery item '{item_id}' for user '{user_id}'")
        return True


grocery_repo = GroceryRepository()
