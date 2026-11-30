"""Configuration default tests that do not require cloud credentials."""

import unittest
from pathlib import Path

from app.core.config import Settings


class BackendConfigurationDefaultsTests(unittest.TestCase):
    def test_project_id_matches_intended_google_cloud_project(self):
        self.assertEqual(
            Settings.model_fields["PROJECT_ID"].default,
            "gen-lang-client-0154702453",
        )

    def test_firestore_database_matches_intended_database(self):
        self.assertEqual(
            Settings.model_fields["FIRESTORE_DATABASE"].default,
            "ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363",
        )

    def test_env_example_matches_project_and_database_defaults(self):
        example = Path(__file__).with_name(".env.example").read_text()
        self.assertIn("PROJECT_ID=gen-lang-client-0154702453", example)
        self.assertIn(
            "FIRESTORE_DATABASE=ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363",
            example,
        )

    def test_exact_cors_origins_are_parsed_and_deduplicated(self):
        settings = Settings(
            _env_file=None,
            CORS_ALLOWED_ORIGINS=" https://kharcha.example/,https://preview.example,https://kharcha.example ",
        )
        self.assertEqual(
            settings.cors_allowed_origins,
            ["https://kharcha.example", "https://preview.example"],
        )

    def test_wildcard_cors_origin_is_rejected(self):
        with self.assertRaises(ValueError):
            Settings(_env_file=None, CORS_ALLOWED_ORIGINS="*")

    def test_non_loopback_http_cors_origin_is_rejected(self):
        with self.assertRaises(ValueError):
            Settings(_env_file=None, CORS_ALLOWED_ORIGINS="http://kharcha.example")

    def test_receipt_storage_defaults_to_local_and_accepts_gcs(self):
        self.assertEqual(Settings(_env_file=None).RECEIPT_STORAGE_BACKEND, "local")
        self.assertEqual(
            Settings(_env_file=None, RECEIPT_STORAGE_BACKEND="GCS").RECEIPT_STORAGE_BACKEND,
            "gcs",
        )


if __name__ == "__main__":
    unittest.main()
