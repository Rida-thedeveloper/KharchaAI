"""FastAPI Application Entrypoint for KharchaAI Backend."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings

# Router imports
from app.api.health import router as health_router
from app.api.users import router as users_router
from app.api.expenses import router as expenses_router
from app.api.budgets import router as budgets_router
from app.api.groceries import router as groceries_router
from app.api.insights import router as insights_router
from app.api.analytics import router as analytics_router
from app.api.agent import router as agent_router
from app.api.receipts import router as receipts_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend REST API for KharchaAI — AI-Powered Household Financial Agent for Pakistani Households",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url=f"{settings.API_PREFIX}/v1/openapi.json",
)

# Health router at base API prefix
app.include_router(health_router, prefix=settings.API_PREFIX)

# V1 REST API Routers
V1_PREFIX = f"{settings.API_PREFIX}/v1"
app.include_router(users_router, prefix=V1_PREFIX)
app.include_router(expenses_router, prefix=V1_PREFIX)
app.include_router(budgets_router, prefix=V1_PREFIX)
app.include_router(groceries_router, prefix=V1_PREFIX)
app.include_router(insights_router, prefix=V1_PREFIX)
app.include_router(analytics_router, prefix=V1_PREFIX)
app.include_router(agent_router, prefix=V1_PREFIX)
app.include_router(receipts_router, prefix=V1_PREFIX)


@app.get("/")
def root():
    return {
        "app": "KharchaAI Backend",
        "version": settings.VERSION,
        "message": "AI-Powered Household Financial Agent for Pakistan is running",
        "docs": "/docs",
        "api_v1": V1_PREFIX,
    }


# Keep CORS outside FastAPI's ServerErrorMiddleware so browser clients receive
# CORS headers on unhandled 500 responses as well as normal API responses.
# Expo native requests do not use browser CORS. Production web origins must be
# explicitly added here; never combine wildcard origins with credentials.
def configure_cors(application, allowed_origins=None):
    """Apply exact configured origins plus loopback-only origins for local development."""
    return CORSMiddleware(
        app=application,
        allow_origins=settings.cors_allowed_origins if allowed_origins is None else allowed_origins,
        allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1)(:\d+)?$|^https://.*\.web\.app$|^https://.*\.firebaseapp\.com$|^https://.*\.vercel\.app$",
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=[
            "Retry-After",
            "X-RateLimit-Limit-Requests",
            "X-RateLimit-Remaining-Requests",
            "X-RateLimit-Reset-Requests",
            "X-RateLimit-Limit-Tokens",
            "X-RateLimit-Remaining-Tokens",
            "X-RateLimit-Reset-Tokens",
        ],
    )


app = configure_cors(app)
