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


if __name__ == "__main__":
    unittest.main()
