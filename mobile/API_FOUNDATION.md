# Mobile API foundation

The API client is in `src/services/`. Configure `EXPO_PUBLIC_BACKEND_URL` to the backend origin (for example, the development computer's LAN address for a physical phone). The client appends `/api/v1`; pass endpoint paths such as `expenses` or `analytics/monthly-summary` without that prefix.

The client supports JSON requests, `FormData` uploads, GET/POST/PATCH/DELETE, a 15-second abort timeout, and structured errors. It does not log request data or credentials. For multipart uploads, it leaves `Content-Type` unset so `fetch` adds the multipart boundary.

All current API routes depend on `get_current_user` and require a valid Firebase ID token in an `Authorization: Bearer` header. The authentication provider registers the signed-in user's `getIdToken()` method with `setIdTokenProvider`; the API client refuses to send protected requests when no token is available. The app does not contain project-specific Firebase configuration or a development token. See `FIREBASE_SETUP.md` for the values and Console setup needed to enable sign-in. The backend currently requires Firebase project configuration and Google token verification; production deployment must provide and validate that setup. `ALLOW_DEV_AUTH` remains disabled unless explicitly enabled by the backend environment and must not be enabled for public deployments.

The backend expense and budget create schemas currently include a `user_id` field, but their route handlers overwrite it with the authenticated identity. A request body ID is not an authentication mechanism; mobile integration must use the verified token and must not rely on a caller-supplied ID for ownership.

The backend CORS middleware permits localhost and 127.0.0.1 browser origins on any port, with credentials disabled. This supports local Expo Web; native Expo requests are not subject to browser CORS. No production web origin is configured in this repository. Before deploying a web client, replace the local-only origin policy with the exact production origin allowlist; do not add wildcard origins with credentials.
