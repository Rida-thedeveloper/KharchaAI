"""Safety tests for the explicitly opt-in local Firebase emulator mode."""

import os
import unittest
from unittest.mock import Mock, patch

from pydantic import ValidationError

from app.core.config import LOCAL_FIREBASE_EMULATOR_PROJECT_ID, Settings


class FirebaseEmulatorConfigurationTests(unittest.TestCase):
    def test_normal_configuration_keeps_cloud_defaults_and_emulators_off(self):
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("FIRESTORE_EMULATOR_HOST", None)
            os.environ.pop("FIREBASE_AUTH_EMULATOR_HOST", None)
            config = Settings()

        self.assertFalse(config.USE_FIREBASE_EMULATORS)
        self.assertEqual(config.PROJECT_ID, "gen-lang-client-0154702453")
        self.assertEqual(config.FIRESTORE_DATABASE, "ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363")

    def test_emulator_mode_forces_non_cloud_project_and_default_database(self):
        config = Settings(
            USE_FIREBASE_EMULATORS=True,
            PROJECT_ID="gen-lang-client-0154702453",
            FIRESTORE_DATABASE="ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363",
        )

        self.assertEqual(config.PROJECT_ID, LOCAL_FIREBASE_EMULATOR_PROJECT_ID)
        self.assertEqual(config.FIRESTORE_DATABASE, "(default)")

    def test_emulator_mode_rejects_non_loopback_hosts(self):
        with self.assertRaises(ValidationError):
            Settings(USE_FIREBASE_EMULATORS=True, FIRESTORE_EMULATOR_HOST="firestore.example.com:8080")

    def test_emulator_mode_rejects_cloud_project_override(self):
        with self.assertRaises(ValidationError):
            Settings(
                USE_FIREBASE_EMULATORS=True,
                FIREBASE_EMULATOR_PROJECT_ID="gen-lang-client-0154702453",
            )

    def test_normal_mode_rejects_process_emulator_redirect(self):
        with patch.dict(os.environ, {"FIRESTORE_EMULATOR_HOST": "127.0.0.1:8080"}):
            with self.assertRaises(ValidationError):
                Settings(USE_FIREBASE_EMULATORS=False)


class FirestoreEmulatorClientTests(unittest.TestCase):
    def test_emulator_client_skips_adc_and_cloud_database(self):
        from app.services import db_service

        expected_client = Mock()
        with (
            patch.object(db_service.settings, "USE_FIREBASE_EMULATORS", True),
            patch.object(db_service.settings, "FIREBASE_EMULATOR_PROJECT_ID", LOCAL_FIREBASE_EMULATOR_PROJECT_ID),
            patch.object(db_service.settings, "FIRESTORE_EMULATOR_HOST", "127.0.0.1:8080"),
            patch.object(db_service, "_firestore_client", None),
            patch.object(db_service.firestore, "Client", return_value=expected_client) as create_client,
            patch.object(db_service, "google_auth_default") as adc,
            patch.dict(os.environ, {}, clear=False),
        ):
            os.environ.pop("FIRESTORE_EMULATOR_HOST", None)
            client = db_service.init_firestore_client()

        self.assertIs(client, expected_client)
        create_client.assert_called_once_with(
            project=LOCAL_FIREBASE_EMULATOR_PROJECT_ID,
            database="(default)",
        )
        adc.assert_not_called()


if __name__ == "__main__":
    unittest.main()
