"""Tests for container startup, Docker build context, and configured CORS."""

import unittest
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import configure_cors


class CloudRunAndCorsConfigurationTests(unittest.TestCase):
    def test_dockerfile_uses_cloud_run_port_with_8080_default(self):
        dockerfile = Path(__file__).with_name("Dockerfile").read_text()
        self.assertIn("PORT=8080", dockerfile)
        self.assertIn("--port ${PORT:-8080}", dockerfile)
        self.assertIn("--host 0.0.0.0", dockerfile)

    def test_dockerignore_excludes_secrets_environments_uploads_and_tests(self):
        dockerignore = Path(__file__).with_name(".dockerignore").read_text()
        for required_pattern in (
            ".env.*",
            "**/.env.*",
            "venv/",
            "**/venv/",
            "__pycache__/",
            "*.py[cod]",
            "*service-account*.json",
            "uploads/",
            "test_*.py",
            ".git/",
        ):
            with self.subTest(pattern=required_pattern):
                self.assertIn(required_pattern, dockerignore)
        self.assertFalse(Path(__file__).with_name(".dockerignore").is_symlink())

    def test_configured_origin_passes_authorization_header_preflight_without_credentials(self):
        config = Settings(_env_file=None, CORS_ALLOWED_ORIGINS="https://kharcha.example")
        application = FastAPI()
        application.get("/api/v1/expenses")(lambda: {"ok": True})
        client = TestClient(configure_cors(application, config.cors_allowed_origins))

        response = client.options(
            "/api/v1/expenses",
            headers={
                "Origin": "https://kharcha.example",
                "Access-Control-Request-Method": "GET",
                "Access-Control-Request-Headers": "authorization",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers.get("access-control-allow-origin"), "https://kharcha.example")
        self.assertIn("authorization", response.headers.get("access-control-allow-headers", "").lower())
        self.assertNotEqual(response.headers.get("access-control-allow-credentials"), "true")

    def test_unconfigured_origin_is_rejected_and_localhost_remains_allowed(self):
        application = FastAPI()
        application.get("/")(lambda: {"ok": True})
        client = TestClient(configure_cors(application, []))

        denied = client.options(
            "/",
            headers={
                "Origin": "https://unlisted.example",
                "Access-Control-Request-Method": "GET",
            },
        )
        local = client.options(
            "/",
            headers={
                "Origin": "http://localhost:8081",
                "Access-Control-Request-Method": "GET",
            },
        )

        self.assertEqual(denied.status_code, 400)
        self.assertEqual(local.status_code, 200)
        self.assertEqual(local.headers.get("access-control-allow-origin"), "http://localhost:8081")


if __name__ == "__main__":
    unittest.main()
