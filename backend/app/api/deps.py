"""Authentication Dependency for KharchaAI FastAPI Backend.

Provides production Firebase Authentication / Google ID token verification
with an isolated, securely gated development-only fallback mode.

Rules:
1. In production (ALLOW_DEV_AUTH=False / not set), Bearer token must be a valid Google/Firebase ID token verified via google.oauth2.id_token.verify_firebase_token.
2. In local development ONLY when ALLOW_DEV_AUTH=True, requests can provide X-Dev-User-ID or Bearer dev-<user_id>.
3. User identity is derived strictly from the verified credential and injected into request scope.
4. Clients cannot spoof or override user_id via request payloads.
"""

import logging
import os
from typing import Optional
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from app.core.config import settings

logger = logging.getLogger("kharcha.auth")

security_bearer = HTTPBearer(auto_error=False)
_google_request = google_requests.Request()


class AuthenticatedUser:
    """Represents an authenticated user identity within the request lifecycle."""

    def __init__(
        self,
        user_id: str,
        email: Optional[str] = None,
        auth_provider: str = "firebase",
        is_dev: bool = False,
    ):
        self.user_id = user_id
        self.email = email
        self.auth_provider = auth_provider
        self.is_dev = is_dev

    def __repr__(self) -> str:
        return f"<AuthenticatedUser id={self.user_id} provider={self.auth_provider}>"


def is_dev_auth_allowed() -> bool:
    """Check if local development authentication mode is explicitly permitted.
    
    Security note:
    ALLOW_DEV_AUTH must be explicitly set to 'true', '1', or 'yes' in environment.
    It defaults strictly to False, even in debug mode, ensuring development tokens
    are never permitted implicitly in staging or production.
    """
    env_flag = os.environ.get("ALLOW_DEV_AUTH", "").lower().strip()
    return env_flag in ("1", "true", "yes")


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Security(security_bearer),
) -> AuthenticatedUser:
    """Dependency that verifies the incoming authorization credential and returns AuthenticatedUser.

    Raises:
        HTTPException(401): If token is missing, invalid, or expired.
        HTTPException(403): If dev auth is attempted when forbidden.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization token is missing. Please provide a Bearer token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials.strip()

    # ---------------------------------------------------------
    # Development-Only Authentication Fallback
    # ---------------------------------------------------------
    if token.startswith("dev-"):
        if not is_dev_auth_allowed():
            logger.warning("Attempted to use development bearer token while ALLOW_DEV_AUTH is disabled.")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Development authentication tokens are not permitted in this environment.",
            )

        dev_user_id = token[4:].strip()
        if not dev_user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid dev token: user ID cannot be empty.",
            )

        logger.debug(f"[DEV AUTH] Authenticated user: '{dev_user_id}'")
        return AuthenticatedUser(
            user_id=dev_user_id,
            email=f"{dev_user_id}@dev.local",
            auth_provider="dev_mode",
            is_dev=True,
        )

    # ---------------------------------------------------------
    # Production Google / Firebase ID Token Verification
    # ---------------------------------------------------------
    try:
        # Verifies signature, expiry, issuer (securetoken.google.com/<project_id>), and audience
        claims = id_token.verify_firebase_token(
            token,
            _google_request,
            audience=settings.PROJECT_ID,
        )

        user_id = claims.get("user_id") or claims.get("sub")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Verified token did not contain a valid user identity claim.",
            )

        email = claims.get("email")
        return AuthenticatedUser(
            user_id=user_id,
            email=email,
            auth_provider="firebase",
            is_dev=False,
        )

    except ValueError as ve:
        logger.warning(f"ID token validation failed: {ve}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid authentication token: {str(ve)}",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except Exception as e:
        logger.error(f"Unexpected error verifying authentication token: {e}")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication failed due to token verification error.",
            headers={"WWW-Authenticate": "Bearer"},
        )
