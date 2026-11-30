from pydantic_settings import BaseSettings
from pydantic import Field, field_validator, model_validator
from typing import Optional
import ipaddress
import os
from urllib.parse import urlsplit, urlunsplit


LOCAL_FIREBASE_EMULATOR_PROJECT_ID = "demo-kharchaai-local"


def _require_loopback_emulator_host(value: str, setting_name: str) -> None:
    """Reject emulator endpoints that could redirect local test traffic remotely."""
    if "://" in value:
        raise ValueError(f"{setting_name} must be host:port without a URL scheme")
    host, separator, port_text = value.rpartition(":")
    if not separator or not host or not port_text.isdigit():
        raise ValueError(f"{setting_name} must be a valid loopback host:port")
    host = host.strip("[]").lower()
    is_loopback = host == "localhost"
    if not is_loopback:
        try:
            is_loopback = ipaddress.ip_address(host).is_loopback
        except ValueError:
            is_loopback = False
    if not is_loopback or not 1 <= int(port_text) <= 65535:
        raise ValueError(f"{setting_name} must point to a loopback address")

class Settings(BaseSettings):
    PROJECT_NAME: str = "KharchaAI API"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    
    # Google Cloud Settings
    PROJECT_ID: str = Field(default="gen-lang-client-0154702453", validation_alias="PROJECT_ID")
    LOCATION: str = Field(default="us-central1", validation_alias="LOCATION")
    GCS_BUCKET_NAME: str = Field(default="kharcha-ai-assets-0154702453", validation_alias="GCS_BUCKET_NAME")
    FIRESTORE_DATABASE: str = Field(
        default="ai-studio-b37eb05d-2f45-4588-b1e1-2f8cc6ffd363",
        validation_alias="FIRESTORE_DATABASE"
    )
    CORS_ALLOWED_ORIGINS: str = Field(default="", validation_alias="CORS_ALLOWED_ORIGINS")
    # Emulator mode is opt-in and deliberately uses a non-cloud demo project.
    USE_FIREBASE_EMULATORS: bool = Field(default=False, validation_alias="USE_FIREBASE_EMULATORS")
    FIREBASE_EMULATOR_PROJECT_ID: str = Field(
        default=LOCAL_FIREBASE_EMULATOR_PROJECT_ID,
        validation_alias="FIREBASE_EMULATOR_PROJECT_ID",
    )
    FIRESTORE_EMULATOR_HOST: str = Field(
        default="127.0.0.1:8080", validation_alias="FIRESTORE_EMULATOR_HOST"
    )
    FIREBASE_AUTH_EMULATOR_HOST: str = Field(
        default="127.0.0.1:9099", validation_alias="FIREBASE_AUTH_EMULATOR_HOST"
    )
    GROQ_MODEL: str = Field(default="openai/gpt-oss-20b", validation_alias="GROQ_MODEL")
    GROQ_VISION_MODEL: str = Field(default="qwen/qwen3.8-27b", validation_alias="GROQ_VISION_MODEL")
    GROQ_API_KEY: Optional[str] = Field(default=None, validation_alias="GROQ_API_KEY")
    
    # Deprecated Gemini settings (preserved for backward compatibility if needed)
    GEMINI_MODEL: str = Field(default="gemini-flash-latest", validation_alias="GEMINI_MODEL")
    GEMINI_API_KEY: Optional[str] = Field(default=None, validation_alias="GEMINI_API_KEY")
    
    # Storage and Receipt Upload Settings
    RECEIPT_STORAGE_BACKEND: str = Field(default="local", validation_alias="RECEIPT_STORAGE_BACKEND")
    UPLOAD_DIR: str = Field(default="uploads/receipts", validation_alias="UPLOAD_DIR")
    MAX_UPLOAD_SIZE_BYTES: int = Field(default=10 * 1024 * 1024, validation_alias="MAX_UPLOAD_SIZE_BYTES")  # 10 MB
    
    # Server Settings
    PORT: int = 8080
    DEBUG: bool = True
    ALLOW_DEV_AUTH: bool = Field(default=False, validation_alias="ALLOW_DEV_AUTH")
    
    class Config:
        env_file = ".env"
        extra = "ignore"

    @field_validator("CORS_ALLOWED_ORIGINS")
    @classmethod
    def validate_cors_allowed_origins(cls, value: str) -> str:
        normalized_origins = []
        for raw_origin in value.split(","):
            raw_origin = raw_origin.strip()
            if not raw_origin:
                continue
            parsed = urlsplit(raw_origin)
            try:
                parsed.port
            except ValueError as exc:
                raise ValueError("CORS_ALLOWED_ORIGINS contains an invalid port") from exc
            hostname = (parsed.hostname or "").lower()
            is_loopback_origin = hostname in {"localhost", "127.0.0.1", "::1"}
            if not is_loopback_origin:
                try:
                    is_loopback_origin = ipaddress.ip_address(hostname).is_loopback
                except ValueError:
                    is_loopback_origin = False
            if (
                "*" in raw_origin
                or parsed.scheme.lower() not in {"http", "https"}
                or not hostname
                or parsed.username is not None
                or parsed.password is not None
                or parsed.path not in {"", "/"}
                or parsed.query
                or parsed.fragment
                or (parsed.scheme.lower() == "http" and not is_loopback_origin)
            ):
                raise ValueError(
                    "CORS_ALLOWED_ORIGINS must contain exact HTTPS origins, or HTTP loopback origins, "
                    "without paths or wildcards"
                )
            normalized_origins.append(
                urlunsplit((parsed.scheme.lower(), parsed.netloc.lower(), "", "", ""))
            )
        return ",".join(dict.fromkeys(normalized_origins))

    @property
    def cors_allowed_origins(self) -> list[str]:
        return [origin for origin in self.CORS_ALLOWED_ORIGINS.split(",") if origin]

    @field_validator("RECEIPT_STORAGE_BACKEND")
    @classmethod
    def validate_receipt_storage_backend(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in {"local", "gcs"}:
            raise ValueError("RECEIPT_STORAGE_BACKEND must be either 'local' or 'gcs'")
        return normalized

    @model_validator(mode="after")
    def enforce_emulator_isolation(self):
        process_firestore_host = os.environ.get("FIRESTORE_EMULATOR_HOST", "").strip()
        process_auth_host = os.environ.get("FIREBASE_AUTH_EMULATOR_HOST", "").strip()
        if not self.USE_FIREBASE_EMULATORS:
            if process_firestore_host or process_auth_host:
                raise ValueError(
                    "Firebase emulator host variables are set while emulator mode is disabled. "
                    "Remove them or explicitly enable USE_FIREBASE_EMULATORS."
                )
            return self

        if self.FIREBASE_EMULATOR_PROJECT_ID != LOCAL_FIREBASE_EMULATOR_PROJECT_ID:
            raise ValueError("Emulator mode is restricted to the local demo project ID.")
        _require_loopback_emulator_host(self.FIRESTORE_EMULATOR_HOST, "FIRESTORE_EMULATOR_HOST")
        _require_loopback_emulator_host(
            self.FIREBASE_AUTH_EMULATOR_HOST, "FIREBASE_AUTH_EMULATOR_HOST"
        )
        # Never let a copied cloud .env direct emulator-mode requests to the cloud.
        self.PROJECT_ID = LOCAL_FIREBASE_EMULATOR_PROJECT_ID
        self.FIRESTORE_DATABASE = "(default)"
        return self

settings = Settings()
