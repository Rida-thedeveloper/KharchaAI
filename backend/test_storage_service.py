"""Unit tests for local/GCS receipt storage without contacting Google Cloud."""

import unittest
from types import SimpleNamespace

from app.services.storage_service import (
    GoogleCloudStorageService,
    LocalStorageService,
    create_storage_service,
)


class FakeBlob:
    def __init__(self, bucket, name):
        self.bucket = bucket
        self.name = name
        self.metadata = None
        self.content_type = None

    def upload_from_string(self, data, content_type=None, if_generation_match=None):
        if if_generation_match == 0 and self.name in self.bucket.objects:
            raise AssertionError("GCS write attempted to overwrite an existing object")
        self.bucket.objects[self.name] = (data, content_type, self.metadata)
        self.content_type = content_type

    def exists(self):
        return self.name in self.bucket.objects

    def download_as_bytes(self):
        return self.bucket.objects[self.name][0]

    def delete(self):
        del self.bucket.objects[self.name]


class FakeBucket:
    def __init__(self):
        self.objects = {}

    def blob(self, name):
        blob = FakeBlob(self, name)
        if name in self.objects:
            _, blob.content_type, blob.metadata = self.objects[name]
        return blob

    def list_blobs(self, prefix):
        return [self.blob(name) for name in self.objects if name.startswith(prefix)]


class FakeStorageClient:
    def __init__(self):
        self.test_bucket = FakeBucket()

    def bucket(self, name):
        if name != "test-receipts":
            raise AssertionError("Unexpected bucket selected")
        return self.test_bucket


class ReceiptStorageServiceTests(unittest.TestCase):
    def test_factory_keeps_local_storage_as_default_and_can_select_gcs(self):
        local_config = SimpleNamespace(RECEIPT_STORAGE_BACKEND="local", UPLOAD_DIR="uploads/receipts")
        gcs_config = SimpleNamespace(
            RECEIPT_STORAGE_BACKEND="gcs",
            GCS_BUCKET_NAME="test-receipts",
            UPLOAD_DIR="uploads/receipts",
        )

        self.assertIsInstance(create_storage_service(local_config), LocalStorageService)
        self.assertIsInstance(
            create_storage_service(gcs_config, client=FakeStorageClient()),
            GoogleCloudStorageService,
        )

    def test_gcs_round_trip_delete_and_user_isolation(self):
        service = GoogleCloudStorageService("test-receipts", client=FakeStorageClient())
        payload = b"isolated test receipt bytes"

        result = service.save_file(payload, "receipt.jpg", "image/jpeg", "firebase-user-a")
        storage_ref = result["storage_ref"]

        self.assertTrue(storage_ref.startswith("firebase-user-a/"))
        self.assertEqual(service.get_file(storage_ref, "firebase-user-a"), payload)
        self.assertIsNone(service.get_file(storage_ref, "firebase-user-b"))

        by_id = service.get_file_by_upload_id(result["upload_id"], "firebase-user-a")
        self.assertEqual(by_id["file_bytes"], payload)
        self.assertEqual(by_id["content_type"], "image/jpeg")
        self.assertFalse(service.delete_file(storage_ref, "firebase-user-b"))
        self.assertEqual(service.get_file(storage_ref, "firebase-user-a"), payload)
        self.assertTrue(service.delete_file(storage_ref, "firebase-user-a"))
        self.assertIsNone(service.get_file(storage_ref, "firebase-user-a"))

    def test_gcs_rejects_invalid_references_and_upload_ids(self):
        service = GoogleCloudStorageService("test-receipts", client=FakeStorageClient())
        self.assertIsNone(service.get_file("other-user/file.jpg", "firebase-user-a"))
        self.assertIsNone(service.get_file_by_upload_id("../private", "firebase-user-a"))
        self.assertFalse(service.delete_file("other-user/file.jpg", "firebase-user-a"))

    def test_gcs_requires_configured_bucket(self):
        with self.assertRaises(ValueError):
            GoogleCloudStorageService("")


if __name__ == "__main__":
    unittest.main()
