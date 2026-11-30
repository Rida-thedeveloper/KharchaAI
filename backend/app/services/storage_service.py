"""Storage Service Abstraction for KharchaAI.

Provides a clean interface for storing uploaded documents (receipts, bills)
with local filesystem storage for development and test environments,
architected for seamless swapping with Google Cloud Storage in production.
"""

import os
import posixpath
import uuid
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from google.api_core.exceptions import NotFound
from google.cloud import storage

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


class GoogleCloudStorageService(BaseStorageService):
    """Private, user-scoped receipt storage backed by GCS and ADC."""

    _MIME_BY_EXTENSION = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
        ".pdf": "application/pdf",
    }

    def __init__(self, bucket_name: str, client=None):
        if not bucket_name or not bucket_name.strip():
            raise ValueError("GCS_BUCKET_NAME is required when receipt storage uses GCS")
        self.bucket_name = bucket_name.strip()
        self._client = client

    def _bucket(self):
        # Creating the client without explicit credentials uses ADC. Cloud Run supplies
        # credentials through its configured service identity.
        if self._client is None:
            self._client = storage.Client()
        return self._client.bucket(self.bucket_name)

    @staticmethod
    def _clean_user_id(user_id: str) -> str:
        cleaned = posixpath.basename((user_id or "").strip().replace("\\", "/"))
        return cleaned if cleaned and cleaned not in {".", ".."} else "default_user"

    @classmethod
    def _reference_parts(cls, storage_ref: str, user_id: str):
        normalized = (storage_ref or "").replace("\\", "/")
        parts = normalized.split("/")
        if len(parts) != 2:
            return None
        ref_user, filename = parts
        if (
            ref_user != cls._clean_user_id(user_id)
            or not filename
            or filename in {".", ".."}
            or posixpath.basename(filename) != filename
        ):
            return None
        return ref_user, filename

    @classmethod
    def _safe_upload_id(cls, upload_id: str) -> Optional[str]:
        clean_id = (upload_id or "").strip()
        if not clean_id or clean_id in {".", ".."} or posixpath.basename(clean_id) != clean_id or "\\" in clean_id:
            return None
        return clean_id

    @classmethod
    def _extension(cls, filename: str, content_type: str) -> str:
        safe_name = (filename or "").replace("\\", "/").rsplit("/", 1)[-1]
        extension = posixpath.splitext(safe_name)[1].lower()
        if extension == ".jpeg":
            return ".jpg"
        if extension in cls._MIME_BY_EXTENSION:
            return extension
        return next(
            (ext for ext, mime in cls._MIME_BY_EXTENSION.items() if mime == content_type),
            ".bin",
        )

    def save_file(
        self,
        file_bytes: bytes,
        original_filename: str,
        content_type: str,
        user_id: str,
    ) -> Dict[str, Any]:
        clean_user = self._clean_user_id(user_id)
        upload_id = str(uuid.uuid4())
        extension = self._extension(original_filename, content_type)
        filename = f"{upload_id}{extension}"
        storage_ref = f"{clean_user}/{filename}"
        safe_original_name = (original_filename or filename).replace("\\", "/").rsplit("/", 1)[-1]
        timestamp = datetime.now(timezone.utc).isoformat()

        blob = self._bucket().blob(storage_ref)
        blob.metadata = {"owner_uid": clean_user, "original_filename": safe_original_name}
        blob.upload_from_string(file_bytes, content_type=content_type, if_generation_match=0)

        return {
            "upload_id": upload_id,
            "storage_ref": storage_ref,
            "original_filename": safe_original_name,
            "content_type": content_type,
            "file_size_bytes": len(file_bytes),
            "upload_timestamp": timestamp,
            "status": "uploaded",
        }

    def get_file(self, storage_ref: str, user_id: str) -> Optional[bytes]:
        parts = self._reference_parts(storage_ref, user_id)
        if parts is None:
            return None
        ref_user, filename = parts
        blob = self._bucket().blob(f"{ref_user}/{filename}")
        try:
            if not blob.exists():
                return None
            return blob.download_as_bytes()
        except NotFound:
            return None

    def get_file_by_upload_id(self, upload_id: str, user_id: str) -> Optional[Dict[str, Any]]:
        clean_id = self._safe_upload_id(upload_id)
        if clean_id is None:
            return None
        clean_user = self._clean_user_id(user_id)
        prefix = f"{clean_user}/{clean_id}"
        for blob in self._bucket().list_blobs(prefix=prefix):
            filename = posixpath.basename(blob.name)
            extension = posixpath.splitext(filename)[1].lower()
            if filename != f"{clean_id}{extension}" or extension not in self._MIME_BY_EXTENSION:
                continue
            try:
                file_bytes = blob.download_as_bytes()
            except NotFound:
                return None
            return {
                "file_bytes": file_bytes,
                "filename": filename,
                "content_type": blob.content_type or self._MIME_BY_EXTENSION[extension],
                "storage_ref": f"{clean_user}/{filename}",
            }
        return None

    def delete_file(self, storage_ref: str, user_id: str) -> bool:
        parts = self._reference_parts(storage_ref, user_id)
        if parts is None:
            return False
        ref_user, filename = parts
        blob = self._bucket().blob(f"{ref_user}/{filename}")
        try:
            if not blob.exists():
                return False
            blob.delete()
            return True
        except NotFound:
            return False


def create_storage_service(config=settings, client=None) -> BaseStorageService:
    """Choose local storage for development or GCS for persistent production storage."""
    backend = config.RECEIPT_STORAGE_BACKEND
    if backend == "local":
        return LocalStorageService(base_dir=config.UPLOAD_DIR)
    if backend == "gcs":
        return GoogleCloudStorageService(config.GCS_BUCKET_NAME, client=client)
    raise ValueError("RECEIPT_STORAGE_BACKEND must be either 'local' or 'gcs'")


# Local filesystem storage remains the safe development default.
storage_service: BaseStorageService = create_storage_service()
