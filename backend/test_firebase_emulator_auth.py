"""Unit checks for emulator auth boundaries; all Firebase token claims are mocked."""

import unittest
from unittest.mock import patch

from fastapi import HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials

from app.api import deps


def make_request(client_host="127.0.0.1"):
    return Request({
        "type": "http",
        "http_version": "1.1",
        "method": "GET",
        "scheme": "http",
        "path": "/api/v1/expenses",
        "raw_path": b"/api/v1/expenses",
        "query_string": b"",
        "headers": [],
        "client": (client_host, 50000),
        "server": ("127.0.0.1", 8765),
    })


class FirebaseEmulatorAuthBoundaryTests(unittest.TestCase):
    def test_identity_comes_from_verified_emulator_claims(self):
        with patch.object(deps.settings, "USE_FIREBASE_EMULATORS", True), patch.object(
            deps, "verify_emulator_firebase_token", return_value={"uid": "emulator-user", "email": "local@example.test"}
        ) as verify:
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="emulator-only-token")
            user = deps.get_current_user(make_request(), credentials)

        verify.assert_called_once_with("emulator-only-token")
        self.assertEqual(user.user_id, "emulator-user")
        self.assertEqual(user.auth_provider, "firebase_emulator")
        self.assertFalse(user.is_dev)

    def test_emulator_mode_rejects_remote_clients_before_token_verification(self):
        with patch.object(deps.settings, "USE_FIREBASE_EMULATORS", True), patch.object(
            deps, "verify_emulator_firebase_token"
        ) as verify:
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="emulator-only-token")
            with self.assertRaises(HTTPException) as raised:
                deps.get_current_user(make_request("192.0.2.25"), credentials)

        self.assertEqual(raised.exception.status_code, 403)
        verify.assert_not_called()

    def test_dev_auth_stays_disabled_when_emulator_mode_is_on(self):
        with patch.object(deps.settings, "USE_FIREBASE_EMULATORS", True), patch.dict(
            "os.environ", {"ALLOW_DEV_AUTH": "true"}
        ):
            self.assertFalse(deps.is_dev_auth_allowed())


if __name__ == "__main__":
    unittest.main()
