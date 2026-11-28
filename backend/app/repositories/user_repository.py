"""User Repository for Firestore CRUD operations."""

import logging
import uuid
from datetime import datetime, timezone
from typing import Optional, Dict, Any

from app.models.user import User, UserCreate, UserUpdate
from app.services.db_service import get_db

logger = logging.getLogger("kharcha.repositories.user")
COLLECTION_NAME = "users"


class UserRepository:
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

    def create_user(self, user_in: UserCreate) -> User:
        """Create a new user document in Firestore."""
        user_id = user_in.user_id or str(uuid.uuid4())
        doc_ref = self.collection.document(user_id)

        # Check if already exists to prevent accidental overwrite
        existing = doc_ref.get()
        if existing.exists:
            raise ValueError(f"User with ID '{user_id}' already exists")

        now = datetime.now(timezone.utc)
        user_data = user_in.model_dump()
        user_data["user_id"] = user_id
        user_data["created_at"] = now
        user_data["updated_at"] = now

        doc_ref.set(user_data)
        logger.info(f"Created user record with ID '{user_id}'")
        return User(**user_data)

    def get_user(self, user_id: str) -> Optional[User]:
        """Retrieve user by ID."""
        doc = self.collection.document(user_id).get()
        if not doc.exists:
            return None
        data = doc.to_dict()
        return User(**data)

    def update_user(self, user_id: str, user_in: UserUpdate) -> Optional[User]:
        """Update existing user record."""
        doc_ref = self.collection.document(user_id)
        doc = doc_ref.get()
        if not doc.exists:
            return None

        update_dict: Dict[str, Any] = {
            k: v for k, v in user_in.model_dump(exclude_unset=True).items() if v is not None
        }
        if not update_dict:
            return User(**doc.to_dict())

        update_dict["updated_at"] = datetime.now(timezone.utc)
        doc_ref.update(update_dict)

        updated_doc = doc_ref.get()
        return User(**updated_doc.to_dict())

    def delete_user(self, user_id: str) -> bool:
        """Delete user record."""
        doc_ref = self.collection.document(user_id)
        doc = doc_ref.get()
        if not doc.exists:
            return False
        doc_ref.delete()
        logger.info(f"Deleted user record '{user_id}'")
        return True


user_repo = UserRepository()
