"""AI-generated financial insights data models."""

from datetime import datetime
from enum import Enum
from typing import Optional
from pydantic import BaseModel, Field


class InsightType(str, Enum):
    SAVING_TIP = "saving_tip"
    WARNING = "warning"
    ANOMALY = "anomaly"
    BUDGET_ALERT = "budget_alert"
    MONTHLY_SUMMARY = "monthly_summary"


class InsightStatus(str, Enum):
    NEW = "new"
    READ = "read"
    DISMISSED = "dismissed"
    ACTIONED = "actioned"


class InsightBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200, description="Concise insight title")
    description: str = Field(..., min_length=1, description="Actionable insight description in Roman Urdu or English")
    insight_type: InsightType = Field(default=InsightType.SAVING_TIP)
    related_category: Optional[str] = Field(default=None, description="Related expense category if applicable")


class InsightCreate(InsightBase):
    user_id: str = Field(..., min_length=1, description="Owner user ID")
    status: InsightStatus = Field(default=InsightStatus.NEW)


class InsightUpdate(BaseModel):
    status: InsightStatus = Field(..., description="Updated status of insight")


class Insight(InsightBase):
    insight_id: str = Field(..., description="Unique Insight document ID")
    user_id: str = Field(..., description="Owner user ID")
    status: InsightStatus = Field(default=InsightStatus.NEW)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        from_attributes = True
