from pydantic_settings import BaseSettings
from pydantic import Field
from typing import Optional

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
    GROQ_MODEL: str = Field(default="openai/gpt-oss-20b", validation_alias="GROQ_MODEL")
    GROQ_VISION_MODEL: str = Field(default="qwen/qwen3.8-27b", validation_alias="GROQ_VISION_MODEL")
    GROQ_API_KEY: Optional[str] = Field(default=None, validation_alias="GROQ_API_KEY")
    
    # Deprecated Gemini settings (preserved for backward compatibility if needed)
    GEMINI_MODEL: str = Field(default="gemini-flash-latest", validation_alias="GEMINI_MODEL")
    GEMINI_API_KEY: Optional[str] = Field(default=None, validation_alias="GEMINI_API_KEY")
    
    # Storage and Receipt Upload Settings
    UPLOAD_DIR: str = Field(default="uploads/receipts", validation_alias="UPLOAD_DIR")
    MAX_UPLOAD_SIZE_BYTES: int = Field(default=10 * 1024 * 1024, validation_alias="MAX_UPLOAD_SIZE_BYTES")  # 10 MB
    
    # Server Settings
    PORT: int = 8080
    DEBUG: bool = True
    
    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
