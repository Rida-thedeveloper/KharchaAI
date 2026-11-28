from fastapi import APIRouter
from app.core.config import settings

router = APIRouter(tags=["Health"])

@router.get("/health")
def health_check():
    return {
        "status": "online",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "project_id": settings.PROJECT_ID,
        "location": settings.LOCATION,
        "currency": "PKR"
    }
