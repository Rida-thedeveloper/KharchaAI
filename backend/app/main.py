from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.health import router as health_router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API for KharchaAI — AI-Powered Household Financial Agent for Pakistan"
)

# CORS Middleware to allow React Native mobile requests
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health_router, prefix=settings.API_PREFIX)

@app.get("/")
def root():
    return {
        "app": "KharchaAI Backend",
        "message": "AI-Powered Household Financial Agent for Pakistan is running",
        "docs": "/docs"
    }
