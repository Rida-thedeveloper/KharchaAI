from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "KharchaAI API"
    VERSION: str = "1.0.0"
    API_PREFIX: str = "/api"
    
    # Google Cloud Settings
    PROJECT_ID: str = "gen-lang-client-0154702453"
    LOCATION: str = "us-central1"
    GCS_BUCKET_NAME: str = "kharcha-ai-assets-0154702453"
    FIRESTORE_DATABASE: str = "(default)"
    GEMINI_MODEL: str = "gemini-1.5-flash"
    
    # Server Settings
    PORT: int = 8080
    DEBUG: bool = True
    
    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
