"""Firestore Database Service for KharchaAI

Connects to Google Cloud Firestore using official Google Cloud SDK.
Supports specified database instance and graceful credential handling
(Standard ADC with fallback to local development gcloud token).
"""

import logging
import os
import shutil
import subprocess
from typing import Optional, Dict, Any

from google.cloud import firestore
from google.auth import default as google_auth_default
from google.auth.exceptions import DefaultCredentialsError
from google.oauth2.credentials import Credentials

from app.core.config import settings

logger = logging.getLogger("kharcha.db_service")

_firestore_client: Optional[firestore.Client] = None


def get_gcloud_credentials() -> Optional[Credentials]:
    """Attempt to obtain OAuth2 credentials via active gcloud CLI session for local development."""
    gcloud_path = shutil.which("gcloud")
    if not gcloud_path:
        # Check standard default installation paths on Windows
        standard_win_path = os.path.expandvars(
            r"%LOCALAPPDATA%\Google\Cloud SDK\google-cloud-sdk\bin\gcloud.cmd"
        )
        if os.path.exists(standard_win_path):
            gcloud_path = standard_win_path

    if not gcloud_path:
        return None

    try:
        token = subprocess.check_output(
            [gcloud_path, "auth", "print-access-token"],
            stderr=subprocess.DEVNULL,
            timeout=10,
        ).decode("utf-8").strip()
        if token:
            return Credentials(token)
    except Exception as e:
        logger.debug(f"Could not retrieve token from gcloud CLI: {e}")
        return None
    return None


def init_firestore_client() -> firestore.Client:
    """Initialize and return a Firestore Client instance.
    
    Tries Application Default Credentials (ADC) first.
    If missing, attempts local developer fallback using gcloud CLI.
    """
    global _firestore_client
    if _firestore_client is not None:
        return _firestore_client

    if settings.USE_FIREBASE_EMULATORS:
        # The Firestore SDK automatically uses FIRESTORE_EMULATOR_HOST and
        # anonymous credentials. Do not resolve ADC or fall back to cloud here.
        os.environ["FIRESTORE_EMULATOR_HOST"] = settings.FIRESTORE_EMULATOR_HOST
        os.environ["GOOGLE_CLOUD_PROJECT"] = settings.FIREBASE_EMULATOR_PROJECT_ID
        _firestore_client = firestore.Client(
            project=settings.FIREBASE_EMULATOR_PROJECT_ID,
            database="(default)",
        )
        logger.info("Firestore Emulator selected for the local demo project.")
        return _firestore_client

    if os.environ.get("FIRESTORE_EMULATOR_HOST"):
        # Guard against the Firestore SDK silently redirecting an ordinary run.
        raise RuntimeError(
            "FIRESTORE_EMULATOR_HOST is set while emulator mode is disabled. "
            "Refusing to choose a Firestore target."
        )

    project_id = settings.PROJECT_ID
    database_id = settings.FIRESTORE_DATABASE

    credentials = None
    sa_key_json = os.environ.get("GCP_SA_KEY_JSON") or os.environ.get("GOOGLE_APPLICATION_CREDENTIALS_JSON")
    if sa_key_json:
        try:
            import json
            from google.oauth2 import service_account
            key_data = json.loads(sa_key_json)
            credentials = service_account.Credentials.from_service_account_info(key_data)
            logger.info("Using GCP credentials from environment variable JSON.")
        except Exception as e:
            logger.warning(f"Failed to parse GCP_SA_KEY_JSON: {e}")

    if credentials is None:
        try:
            credentials, discovered_project = google_auth_default()
            logger.info("Using standard Google Application Default Credentials (ADC).")
        except DefaultCredentialsError:
            logger.warning(
                "Application Default Credentials not found. Attempting local gcloud developer credentials..."
            )
            credentials = get_gcloud_credentials()

    if credentials is None:
        error_msg = (
            "No Google Cloud credentials found. "
            "Please run 'gcloud auth application-default login' in your terminal."
        )
        logger.error(error_msg)
        raise RuntimeError(error_msg)

    # Initialize Firestore client with explicit database ID
    if database_id and database_id != "(default)":
        _firestore_client = firestore.Client(
            project=project_id,
            database=database_id,
            credentials=credentials,
        )
    else:
        _firestore_client = firestore.Client(
            project=project_id,
            credentials=credentials,
        )

    logger.info(
        f"Firestore Client successfully initialized for project '{project_id}', database '{_firestore_client._database}'."
    )
    return _firestore_client


def get_db() -> firestore.Client:
    """Dependency / accessor to get the singleton Firestore client."""
    return init_firestore_client()


def verify_firestore_connection() -> Dict[str, Any]:
    """Perform a lightweight connectivity verification against the Firestore database."""
    try:
        db = get_db()
        # Perform a lightweight metadata/collection check
        collections = list(db.collections())
        col_names = [c.id for c in collections]
        return {
            "status": "connected",
            "project": db.project,
            "database": getattr(db, "_database", settings.FIRESTORE_DATABASE),
            "existing_collections": col_names,
            "is_healthy": True,
        }
    except Exception as exc:
        logger.error(f"Firestore connectivity verification failed: {exc}")
        return {
            "status": "error",
            "project": settings.PROJECT_ID,
            "database": settings.FIRESTORE_DATABASE,
            "error": str(exc),
            "is_healthy": False,
        }
