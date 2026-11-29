"""Storage Service Abstraction for KharchaAI.

Provides a clean interface for storing uploaded documents (receipts, bills)
with local filesystem storage for development and test environments,
architected for seamless swapping with Google Cloud Storage in production.
"""

import os
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from app.core.config import settings


class BaseStorageService(ABC):
    """Abstract base storage interface for receipt and document storage."""

    @abstractmethod
    def save_file(
        self,
        file_bytes: bytes,
        original_filename: str,
        content_type: str,
        user_id: str,
    ) -> Dict[str, Any]:
        """Persist a file securely and return metadata."""
        pass

    @abstractmethod
    def get_file(self, storage_ref: str, user_id: str) -> Optional[bytes]:
        """Retrieve stored file bytes by storage reference and user_id."""
        pass

    @abstractmethod
    def get_file_by_upload_id(self, upload_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve stored file details and bytes by upload_id and user_id."""
        pass

    @abstractmethod
    def delete_file(self, storage_ref: str, user_id: str) -> bool:
        """Delete stored file by storage reference and user_id."""
        pass


class LocalStorageService(BaseStorageService):
    """Local filesystem storage implementation with user-scoped isolation."""

    def __init__(self, base_dir: Optional[str] = None):
        self.base_dir = os.path.abspath(base_dir or settings.UPLOAD_DIR)

    def _resolve_user_dir(self, user_id: str) -> str:
        """Resolve and validate user-scoped storage directory preventing path traversal."""
        # Sanitize user_id to prevent directory breakout
        clean_user_id = os.path.basename(user_id.strip())
        if not clean_user_id or clean_user_id in (".", ".."):
            clean_user_id = "default_user"

        target_dir = os.path.abspath(os.path.join(self.base_dir, clean_user_id))
        common = os.path.commonpath([self.base_dir, target_dir])
        if common != self.base_dir:
            raise ValueError("Path traversal detected in user storage path resolution.")
        return target_dir

    def _get_extension(self, filename: str, content_type: str) -> str:
        """Determine a clean, validated extension."""
        ext_map = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp",
            "application/pdf": ".pdf",
        }
        _, orig_ext = os.path.splitext(filename)
        orig_ext = orig_ext.lower().strip()
        if orig_ext in (".jpg", ".jpeg", ".png", ".webp", ".pdf"):
            return ".jpg" if orig_ext == ".jpeg" else orig_ext
        return ext_map.get(content_type, ".bin")

    def save_file(
        self,
        file_bytes: bytes,
        original_filename: str,
        content_type: str,
        user_id: str,
    ) -> Dict[str, Any]:
        """Save a file inside the isolated user directory.
        
        Args:
            file_bytes: Raw file content bytes.
            original_filename: Client-supplied filename (sanitized for metadata only).
            content_type: Validated MIME type.
            user_id: Authenticated user ID.

        Returns:
            Dictionary with upload metadata. Absolute local filesystem paths are not exposed.
        """
        user_dir = self._resolve_user_dir(user_id)
        os.makedirs(user_dir, exist_ok=True)

        upload_id = str(uuid.uuid4())
        ext = self._get_extension(original_filename, content_type)
        safe_filename = f"{upload_id}{ext}"
        destination_path = os.path.join(user_dir, safe_filename)

        with open(destination_path, "wb") as f:
            f.write(file_bytes)

        clean_user_id = os.path.basename(user_dir)
        storage_ref = f"{clean_user_id}/{safe_filename}"
        clean_original_filename = os.path.basename(original_filename) if original_filename else safe_filename

        return {
            "upload_id": upload_id,
            "storage_ref": storage_ref,
            "original_filename": clean_original_filename,
            "content_type": content_type,
            "file_size_bytes": len(file_bytes),
            "upload_timestamp": datetime.now(timezone.utc).isoformat(),
            "status": "uploaded",
        }

    def get_file(self, storage_ref: str, user_id: str) -> Optional[bytes]:
        """Retrieve stored file bytes ensuring user isolation."""
        clean_ref = os.path.normpath(storage_ref).replace("\\", "/")
        parts = clean_ref.split("/")
        if len(parts) != 2:
            return None

        ref_user, filename = parts
        user_dir = self._resolve_user_dir(user_id)
        if os.path.basename(user_dir) != ref_user:
            return None  # Cross-user access blocked

        file_path = os.path.abspath(os.path.join(user_dir, os.path.basename(filename)))
        common = os.path.commonpath([user_dir, file_path])
        if common != user_dir or not os.path.isfile(file_path):
            return None

        with open(file_path, "rb") as f:
            return f.read()

    def get_file_by_upload_id(self, upload_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        """Retrieve stored file details and bytes by upload_id ensuring user isolation."""
        user_dir = self._resolve_user_dir(user_id)
        if not os.path.isdir(user_dir):
            return None

        clean_upload_id = os.path.basename(upload_id.strip())
        if not clean_upload_id or clean_upload_id in (".", ".."):
            return None

        try:
            for entry in os.listdir(user_dir):
                if entry.startswith(clean_upload_id):
                    file_path = os.path.abspath(os.path.join(user_dir, entry))
                    common = os.path.commonpath([user_dir, file_path])
                    if common == user_dir and os.path.isfile(file_path):
                        _, ext = os.path.splitext(entry)
                        ext = ext.lower()
                        mime_map = {
                            ".jpg": "image/jpeg",
                            ".jpeg": "image/jpeg",
                            ".png": "image/png",
                            ".webp": "image/webp",
                            ".pdf": "application/pdf",
                        }
                        content_type = mime_map.get(ext, "application/octet-stream")
                        with open(file_path, "rb") as f:
                            file_bytes = f.read()

                        clean_user = os.path.basename(user_dir)
                        return {
                            "file_bytes": file_bytes,
                            "filename": entry,
                            "content_type": content_type,
                            "storage_ref": f"{clean_user}/{entry}",
                        }
        except OSError:
            return None

        return None

    def delete_file(self, storage_ref: str, user_id: str) -> bool:
        """Delete stored file ensuring user isolation."""
        clean_ref = os.path.normpath(storage_ref).replace("\\", "/")
        parts = clean_ref.split("/")
        if len(parts) != 2:
            return False

        ref_user, filename = parts
        user_dir = self._resolve_user_dir(user_id)
        if os.path.basename(user_dir) != ref_user:
            return False

        file_path = os.path.abspath(os.path.join(user_dir, os.path.basename(filename)))
        common = os.path.commonpath([user_dir, file_path])
        if common != user_dir or not os.path.isfile(file_path):
            return False

        try:
            os.remove(file_path)
            return True
        except OSError:
            return False


# Global default storage service instance
storage_service: BaseStorageService = LocalStorageService()
