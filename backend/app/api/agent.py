"""REST API Router for the Financial Auditor Agent."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

from app.api.deps import get_current_user, AuthenticatedUser
from app.services.auditor_agent import financial_auditor_agent

router = APIRouter(prefix="/agent", tags=["Financial Auditor Agent"])


class AgentQueryRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=1000, description="Financial query in Urdu, Roman Urdu, or English")
    conversation_history: Optional[List[Dict[str, Any]]] = Field(default=None, description="Optional previous messages for multi-turn confirmation context")


class AgentQueryResponse(BaseModel):
    status: str
    user_id: str
    prompt: str
    answer: str
    tools_used: List[str] = Field(default_factory=list)
    iterations: Optional[int] = Field(default=1, description="Number of model tool-calling iterations")
    tool_results: Optional[List[Dict[str, Any]]] = Field(default=None, description="Execution traces of tools invoked")
    error: Optional[str] = None


class AuditTriggerRequest(BaseModel):
    month: Optional[int] = Field(default=None, ge=1, le=12, description="Target month (defaults to current)")
    year: Optional[int] = Field(default=None, ge=2020, le=2100, description="Target year (defaults to current)")


@router.post("/query", response_model=AgentQueryResponse)
def query_financial_agent(
    payload: AgentQueryRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Ask the Financial Auditor Agent a question.

    The Agent dynamically determines and invokes required deterministic tools
    (monthly summary, budget status, anomaly detection, spending trends)
    via Groq native function calling, returning a grounded, evidence-based response.
    """
    res = financial_auditor_agent.ask(
        user_id=current_user.user_id,
        prompt=payload.prompt,
        conversation_history=payload.conversation_history,
    )
    if res.get("status") == "error":
        return AgentQueryResponse(
            status="error",
            user_id=current_user.user_id,
            prompt=payload.prompt,
            answer=res.get("answer", "Unable to complete request."),
            tools_used=res.get("tools_used", []),
            iterations=res.get("iterations", 1),
            tool_results=res.get("tool_results"),
            error=res.get("error"),
        )

    return AgentQueryResponse(
        status="success",
        user_id=current_user.user_id,
        prompt=payload.prompt,
        answer=res.get("answer", ""),
        tools_used=res.get("tools_used", []),
        iterations=res.get("iterations", 1),
        tool_results=res.get("tool_results"),
    )


@router.post("/audit", response_model=Dict[str, Any])
def trigger_financial_audit(
    payload: Optional[AuditTriggerRequest] = None,
    current_user: AuthenticatedUser = Depends(get_current_user),
):
    """Trigger a comprehensive financial audit for the authenticated user.

    Audits budget pacing, spending overshoots, and statistical anomalies (such as utility bill spikes).
    Generates and persists deduplicated structured insights in Firestore for display across the mobile app.
    """
    month = payload.month if payload else None
    year = payload.year if payload else None

    try:
        report = financial_auditor_agent.run_financial_audit(
            user_id=current_user.user_id,
            month=month,
            year=year,
        )
        return report
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Financial audit failed: {str(e)}",
        )
