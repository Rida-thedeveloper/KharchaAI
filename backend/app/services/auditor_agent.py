"""Financial Auditor Agent for KharchaAI.

Leverages Google's `google-genai` SDK with native function calling.
The agent acts as an autonomous financial auditor for Pakistani households:
1. Receives natural language questions (English, Urdu, Roman Urdu).
2. Uses Gemini native function calling to select and invoke deterministic Python calculation tools.
3. Interprets the exact numerical findings to produce grounded answers without hallucinations.
4. Executes structured audits that produce actionable, deduplicated financial insights in Firestore.
"""

import logging
import os
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from google import genai
from google.genai import types
from google.genai.errors import APIError, ServerError

from app.core.config import settings
from app.models.insight import Insight, InsightCreate, InsightStatus, InsightType
from app.repositories.insight_repository import InsightRepository, insight_repo
from app.services.auditor_tools import AuditorTools

logger = logging.getLogger("kharcha.agent.auditor")

SYSTEM_INSTRUCTION = """You are KharchaAI's Financial Auditor Agent — an expert, prudent financial auditor for Pakistani households.
Your duty is to provide strictly accurate, evidence-based audits and answers about household expenses, budgets, utility bills, and grocery spending.

RULES:
1. Grounding & Zero Hallucinations: NEVER invent financial amounts, percentages, or transaction counts. Every single figure in your response MUST come directly from the tool results.
2. Tools First: When the user asks about their spending, budgets, anomalies, trends, or bills, you MUST call the appropriate function tool to inspect their actual financial records.
3. Currency: Always express amounts in Pakistani Rupees (PKR) or Rs. (e.g., Rs. 5,400 or PKR 5,400).
4. Insufficient Data: If the tool reports insufficient history or zero transactions, state this fact clearly and kindly explain that more entries are needed for an accurate comparison.
5. Multilingual Support: Understand English, Urdu, and Roman Urdu. Respond in the language used by the user:
   - If the user writes in English, reply in English.
   - If the user writes in Roman Urdu (e.g. "Mera bijli ka kharcha kaisa hai?"), reply in natural Roman Urdu.
   - If the user writes in Urdu script (e.g. "میرا اس مہینے کا خرچہ کتنا ہے؟"), reply in fluent Urdu.
6. Professional Tone: Be empathetic, constructive, and helpful, like an experienced household accountant helping a Pakistani family manage their budget effectively.
"""


class FinancialAuditorAgent:
    """Orchestrates Gemini native function-calling with deterministic financial tools."""

    def __init__(
        self,
        gemini_client: Optional[genai.Client] = None,
        model_id: Optional[str] = None,
        insight_repository: Optional[InsightRepository] = None,
    ):
        self._client = gemini_client
        self._model_id = model_id or settings.GEMINI_MODEL
        self._insight_repo = insight_repository or insight_repo

    @property
    def client(self) -> genai.Client:
        if self._client is None:
            api_key = settings.GEMINI_API_KEY or os.environ.get("GEMINI_API_KEY")
            if not api_key:
                raise ValueError("GEMINI_API_KEY is not configured in settings or environment.")
            self._client = genai.Client(api_key=api_key)
        return self._client

    def _get_tool_declarations(self, auditor_tools: AuditorTools):
        """Build Python function bindings for native Gemini function calling."""
        return [
            auditor_tools.get_monthly_expense_summary,
            auditor_tools.get_budget_status,
            auditor_tools.detect_spending_anomalies,
            auditor_tools.get_category_spending_trend,
        ]

    def ask(
        self,
        user_id: str,
        prompt: str,
        auditor_tools: Optional[AuditorTools] = None,
    ) -> Dict[str, Any]:
        """Process a user question through Gemini with native function calling.

        Args:
            user_id: Authenticated user ID.
            prompt: User's financial query in English, Urdu, or Roman Urdu.
            auditor_tools: Optional pre-configured tools instance (useful for testing/mocking).

        Returns:
            Dict containing answer, tools_used, status, and raw tool results.
        """
        tools_instance = auditor_tools or AuditorTools(user_id=user_id)
        tool_functions = self._get_tool_declarations(tools_instance)

        # Map tool names to methods for execution
        tool_dispatch = {
            "get_monthly_expense_summary": tools_instance.get_monthly_expense_summary,
            "get_budget_status": tools_instance.get_budget_status,
            "detect_spending_anomalies": tools_instance.detect_spending_anomalies,
            "get_category_spending_trend": tools_instance.get_category_spending_trend,
        }

        config = types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            tools=tool_functions,
            temperature=0.1,  # Low temperature for deterministic, factual adherence
        )

        tools_invoked: List[str] = []
        tool_results_history: List[Dict[str, Any]] = []

        try:
            # Turn 1: Send user prompt with tool declarations
            response = self.client.models.generate_content(
                model=self._model_id,
                contents=prompt,
                config=config,
            )

            # Check if model requested tool call(s)
            function_calls = getattr(response, "function_calls", None)
            if not function_calls and hasattr(response, "candidates") and response.candidates:
                first_cand = response.candidates[0]
                if hasattr(first_cand, "content") and first_cand.content and hasattr(first_cand.content, "parts"):
                    function_calls = [
                        part.function_call
                        for part in first_cand.content.parts
                        if hasattr(part, "function_call") and part.function_call
                    ]

            # If no function calls requested, model answered directly
            if not function_calls:
                answer = response.text.strip() if response.text else "No response generated."
                return {
                    "status": "success",
                    "user_id": user_id,
                    "prompt": prompt,
                    "answer": answer,
                    "tools_used": [],
                    "tool_results": [],
                }

            # Turn 2: Execute each tool call and collect results
            tool_response_parts = []
            for call in function_calls:
                fn_name = getattr(call, "name", str(call))
                fn_args = dict(getattr(call, "args", {}))
                tools_invoked.append(fn_name)

                if fn_name in tool_dispatch:
                    try:
                        res = tool_dispatch[fn_name](**fn_args)
                    except Exception as exc:
                        logger.error(f"Error executing tool {fn_name}: {exc}")
                        res = {"status": "error", "message": f"Tool execution failed: {str(exc)}"}
                else:
                    res = {"status": "error", "message": f"Unknown tool: {fn_name}"}

                tool_results_history.append({"tool": fn_name, "args": fn_args, "result": res})
                tool_response_parts.append(
                    types.Part.from_function_response(
                        name=fn_name,
                        response={"result": res},
                    )
                )

            # Send tool execution results back to model for final synthesis
            user_content = types.Content(role="user", parts=[types.Part.from_text(text=prompt)])
            model_content = response.candidates[0].content
            tool_content = types.Content(role="user", parts=tool_response_parts)

            final_response = self.client.models.generate_content(
                model=self._model_id,
                contents=[user_content, model_content, tool_content],
                config=config,
            )

            answer = final_response.text.strip() if final_response.text else "No response generated."
            return {
                "status": "success",
                "user_id": user_id,
                "prompt": prompt,
                "answer": answer,
                "tools_used": tools_invoked,
                "tool_results": tool_results_history,
            }

        except (APIError, ServerError) as api_err:
            logger.error(f"Gemini API error during agent query: {api_err}")
            return {
                "status": "error",
                "user_id": user_id,
                "prompt": prompt,
                "answer": "Financial auditor service is temporarily unavailable. Please try again shortly.",
                "error": str(api_err),
                "tools_used": tools_invoked,
            }
        except Exception as e:
            logger.error(f"Unexpected error in agent query: {e}")
            return {
                "status": "error",
                "user_id": user_id,
                "prompt": prompt,
                "answer": "An unexpected error occurred while processing your financial request.",
                "error": str(e),
                "tools_used": tools_invoked,
            }

    def run_financial_audit(
        self,
        user_id: str,
        month: Optional[int] = None,
        year: Optional[int] = None,
        auditor_tools: Optional[AuditorTools] = None,
    ) -> Dict[str, Any]:
        """Perform a comprehensive, deterministic financial audit and create structured insights.

        Workflow:
        1. Evaluates budget status (overspending & high pacing).
        2. Detects statistical spending anomalies (utility spikes & transaction outliers).
        3. Analyzes month-over-month trend.
        4. Synthesizes findings and deduplicates against existing insights in Firestore.
        5. Persists verified new insights for mobile display.

        Returns:
            Structured audit report with created insights and detailed breakdown.
        """
        tools = auditor_tools or AuditorTools(user_id=user_id)
        budget_report = tools.get_budget_status(month=month, year=year)
        anomaly_report = tools.detect_spending_anomalies()
        summary_report = tools.get_monthly_expense_summary(month=month, year=year)

        # Existing insights to prevent duplicates
        existing_insights = self._insight_repo.list_insights(user_id=user_id, limit=50)
        existing_signatures = {
            f"{ins.insight_type}_{ins.related_category}_{ins.title}"
            for ins in existing_insights
            if ins.status != InsightStatus.DISMISSED
        }

        created_insights: List[Insight] = []

        # 1. Inspect Budget Overspending & Alerts
        exceeded = budget_report.get("exceeded_categories", [])
        for item in exceeded:
            cat = item.get("category", "General")
            limit_pkr = item.get("limit_pkr", 0.0)
            spent_pkr = item.get("spent_pkr", 0.0)
            pct = item.get("percentage_used", 0.0)

            title = f"Budget Exceeded: {cat}"
            sig = f"{InsightType.BUDGET_ALERT}_{cat}_{title}"
            if sig not in existing_signatures:
                desc = (
                    f"Aap ka {cat} ka kharcha monthly budget (Rs. {limit_pkr:,.0f}) se tajawuz kar gaya hai. "
                    f"Kul kharcha Rs. {spent_pkr:,.0f} ({pct:.0f}% utilized) ho chuka hai."
                )
                new_ins = self._insight_repo.create_insight(
                    InsightCreate(
                        user_id=user_id,
                        title=title,
                        description=desc,
                        insight_type=InsightType.BUDGET_ALERT,
                        related_category=cat,
                    )
                )
                created_insights.append(new_ins)
                existing_signatures.add(sig)

        # Pacing warnings (fast burn rate early in month)
        pacing_alerts = budget_report.get("pacing_alert_categories", [])
        for item in pacing_alerts:
            cat = item.get("category", "General")
            pct = item.get("percentage_used", 0.0)
            title = f"Fast Spending Alert: {cat}"
            sig = f"{InsightType.WARNING}_{cat}_{title}"
            if sig not in existing_signatures:
                desc = (
                    f"Khabardar: {cat} mein budget tezi se khatam ho raha hai ({pct:.0f}% used). "
                    f"Mahinay ke baaqi dino ke liye kharche mein ehtiat karein."
                )
                new_ins = self._insight_repo.create_insight(
                    InsightCreate(
                        user_id=user_id,
                        title=title,
                        description=desc,
                        insight_type=InsightType.WARNING,
                        related_category=cat,
                    )
                )
                created_insights.append(new_ins)
                existing_signatures.add(sig)

        # 2. Inspect Spending Anomalies & Utility Surges
        anomalies = anomaly_report.get("anomalies_detected", [])
        for anom in anomalies:
            cat = anom.get("category", "General")
            anom_type = anom.get("anomaly_type", "anomaly")
            severity = anom.get("severity", "medium")
            amount_pkr = anom.get("amount_pkr", 0.0)
            desc_text = anom.get("description", "Unusual spending pattern detected.")

            title = f"Spending Spike Detected: {cat}"
            sig = f"{InsightType.ANOMALY}_{cat}_{title}"
            if sig not in existing_signatures:
                desc = (
                    f"Ghair-mamooli kharcha: {cat} mein Rs. {amount_pkr:,.0f} ka kharcha record hua hai. "
                    f"{desc_text}"
                )
                new_ins = self._insight_repo.create_insight(
                    InsightCreate(
                        user_id=user_id,
                        title=title,
                        description=desc,
                        insight_type=InsightType.ANOMALY,
                        related_category=cat,
                    )
                )
                created_insights.append(new_ins)
                existing_signatures.add(sig)

        # 3. Build synthesis summary
        total_spent = summary_report.get("total_expense_pkr", 0.0)
        overall_status = budget_report.get("overall_status", "safe")

        audit_summary = {
            "status": "success",
            "user_id": user_id,
            "audit_timestamp": datetime.now(timezone.utc).isoformat(),
            "overall_status": overall_status,
            "total_spent_pkr": total_spent,
            "new_insights_count": len(created_insights),
            "new_insights": [i.model_dump() for i in created_insights],
            "budget_health": {
                "overall": overall_status,
                "exceeded_count": len(exceeded),
                "pacing_alert_count": len(pacing_alerts),
            },
            "anomalies_count": len(anomalies),
            "insufficient_data_categories": anomaly_report.get("insufficient_history_categories", []),
        }

        return audit_summary


financial_auditor_agent = FinancialAuditorAgent()
