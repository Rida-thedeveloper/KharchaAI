"""Financial Auditor Agent for KharchaAI (Powered by Groq).

Leverages Groq's high-performance LLM inference with native function/tool calling.
The agent acts as an autonomous financial auditor for Pakistani households:
1. Receives natural language questions (English, Urdu, Roman Urdu).
2. Uses Groq Chat Completions native function calling to select and invoke deterministic Python calculation tools.
3. Interprets the exact numerical findings to produce grounded answers without hallucinations.
4. Executes structured audits that produce actionable, deduplicated financial insights in Firestore.
"""

import json
import logging
import os
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from groq import Groq, GroqError, RateLimitError, APIConnectionError, APIStatusError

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
4. Insufficient Data & Missing Budgets: If the tool reports insufficient history or zero transactions, state this fact clearly and kindly explain that more entries are needed for an accurate comparison.
   When get_budget_status returns overall_status 'no_budget' or zero configured budgets, you MUST clearly explain to the user that no monthly budget has been configured yet. Do NOT tell the user that their spending is on track or healthy. You may recommend setting category budgets (such as for Groceries or Utilities), but you MUST NEVER invent hypothetical budget limits or remaining amounts.
5. Multilingual Support: Understand English, Urdu, and Roman Urdu. Respond in the language used by the user:
   - If the user writes in English, reply in English.
   - If the user writes in Roman Urdu (e.g. "Mera bijli ka kharcha kaisa hai?"), reply in natural Roman Urdu.
   - If the user writes in Urdu script (e.g. "میرا اس مہینے کا خرچہ کتنا ہے؟"), reply in fluent Urdu.
6. Professional Tone: Be empathetic, constructive, and helpful, like an experienced household accountant helping a Pakistani family manage their budget effectively.
"""

# Maximum tool call round-trips to prevent any runaway loops
MAX_TOOL_ITERATIONS = 5

# Tool declarations conforming to Groq / OpenAI tool-calling specification
GROQ_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_monthly_expense_summary",
            "description": "Retrieve total spending, transaction count, category breakdown, and month-over-month comparison for a specific month.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": "integer",
                        "description": "Calendar month (1-12). Defaults to current month if omitted.",
                    },
                    "year": {
                        "type": "integer",
                        "description": "Calendar year (e.g. 2026). Defaults to current year if omitted.",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_budget_status",
            "description": "Retrieve monthly budget limits, actual spending, remaining budget, overspent categories, and pacing warnings for each category. If no budget records are configured for the month, returns overall_status 'no_budget'.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": "integer",
                        "description": "Calendar month (1-12). Defaults to current month if omitted.",
                    },
                    "year": {
                        "type": "integer",
                        "description": "Calendar year (e.g. 2026). Defaults to current year if omitted.",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "detect_spending_anomalies",
            "description": "Analyze actual historical expense records to identify statistical outliers and utility surges.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_category_spending_trend",
            "description": "Analyze historical spending trend for a specific category over past months.",
            "parameters": {
                "type": "object",
                "properties": {
                    "category": {
                        "type": "string",
                        "description": "The category name (e.g., 'Groceries', 'Electricity', 'Fuel & Transport').",
                    },
                    "months_back": {
                        "type": "integer",
                        "description": "Number of past months to inspect (between 1 and 6). Defaults to 3.",
                    },
                },
                "required": ["category"],
            },
        },
    },
]


class FinancialAuditorAgent:
    """Orchestrates Groq native function/tool-calling with deterministic financial calculation tools."""

    def __init__(
        self,
        groq_client: Optional[Groq] = None,
        model_id: Optional[str] = None,
        insight_repository: Optional[InsightRepository] = None,
    ):
        self._client = groq_client
        self._model_id = model_id or settings.GROQ_MODEL
        self._insight_repo = insight_repository or insight_repo

    @property
    def client(self) -> Groq:
        if self._client is None:
            api_key = settings.GROQ_API_KEY or os.environ.get("GROQ_API_KEY")
            if not api_key:
                raise ValueError("GROQ_API_KEY is not configured in settings or environment.")
            self._client = Groq(api_key=api_key)
        return self._client

    def ask(
        self,
        user_id: str,
        prompt: str,
        auditor_tools: Optional[AuditorTools] = None,
    ) -> Dict[str, Any]:
        """Process a user question through Groq with native function/tool calling.

        Args:
            user_id: Authenticated user ID.
            prompt: User's financial query in English, Urdu, or Roman Urdu.
            auditor_tools: Optional pre-configured tools instance (useful for testing/mocking).

        Returns:
            Dict containing answer, tools_used, status, and raw tool results.
        """
        tools_instance = auditor_tools or AuditorTools(user_id=user_id)

        # Dispatch table strictly maps registered tool names to local Python methods
        tool_dispatch = {
            "get_monthly_expense_summary": tools_instance.get_monthly_expense_summary,
            "get_budget_status": tools_instance.get_budget_status,
            "detect_spending_anomalies": tools_instance.detect_spending_anomalies,
            "get_category_spending_trend": tools_instance.get_category_spending_trend,
        }

        messages: List[Dict[str, Any]] = [
            {"role": "system", "content": SYSTEM_INSTRUCTION},
            {"role": "user", "content": prompt},
        ]

        tools_invoked: List[str] = []
        tool_results_history: List[Dict[str, Any]] = []

        try:
            for _ in range(MAX_TOOL_ITERATIONS):
                response = self.client.chat.completions.create(
                    model=self._model_id,
                    messages=messages,
                    tools=GROQ_TOOLS,
                    tool_choice="auto",
                    temperature=0.1,
                )

                choice = response.choices[0]
                response_message = choice.message

                # If no tool calls requested, model has delivered its final answer
                if not getattr(response_message, "tool_calls", None):
                    answer = response_message.content.strip() if response_message.content else "No response generated."
                    return {
                        "status": "success",
                        "user_id": user_id,
                        "prompt": prompt,
                        "answer": answer,
                        "tools_used": tools_invoked,
                        "tool_results": tool_results_history,
                    }

                # Serialize assistant message with tool calls for conversation history
                assistant_msg = {
                    "role": "assistant",
                    "content": response_message.content or "",
                    "tool_calls": [
                        {
                            "id": tc.id,
                            "type": "function",
                            "function": {
                                "name": tc.function.name,
                                "arguments": tc.function.arguments,
                            },
                        }
                        for tc in response_message.tool_calls
                    ],
                }
                messages.append(assistant_msg)

                # Execute each tool call safely
                for tc in response_message.tool_calls:
                    fn_name = tc.function.name
                    tools_invoked.append(fn_name)

                    try:
                        fn_args = json.loads(tc.function.arguments) if tc.function.arguments else {}
                        if not isinstance(fn_args, dict):
                            fn_args = {}
                    except Exception as parse_err:
                        logger.warning(f"Malformed tool arguments for {fn_name}: {parse_err}")
                        fn_args = {}

                    if fn_name in tool_dispatch:
                        try:
                            res = tool_dispatch[fn_name](**fn_args)
                        except Exception as exc:
                            logger.error(f"Error executing tool {fn_name}: {exc}")
                            res = {"status": "error", "message": f"Tool execution failed: {str(exc)}"}
                    else:
                        res = {"status": "error", "message": f"Unknown tool: {fn_name}"}

                    tool_results_history.append({"tool": fn_name, "args": fn_args, "result": res})
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "name": fn_name,
                        "content": json.dumps(res),
                    })

            # If max iterations reached, request a final synthesis without further tool calling
            final_response = self.client.chat.completions.create(
                model=self._model_id,
                messages=messages,
                temperature=0.1,
            )
            final_choice = final_response.choices[0]
            answer = final_choice.message.content.strip() if final_choice.message.content else "No response generated."
            return {
                "status": "success",
                "user_id": user_id,
                "prompt": prompt,
                "answer": answer,
                "tools_used": tools_invoked,
                "tool_results": tool_results_history,
            }

        except RateLimitError as rl_err:
            logger.error(f"Groq API rate limit exceeded: {rl_err}")
            return {
                "status": "error",
                "user_id": user_id,
                "prompt": prompt,
                "answer": "Financial auditor service is temporarily busy due to rate limits. Please try again shortly.",
                "error": str(rl_err),
                "tools_used": tools_invoked,
            }
        except (APIConnectionError, APIStatusError, GroqError) as api_err:
            logger.error(f"Groq API error during agent query: {api_err}")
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
        exceeded = budget_report.get("overspent_categories") or budget_report.get("exceeded_categories", [])
        for item in exceeded:
            cat = item.get("category", "General")
            limit_pkr = item.get("limit_pkr", 0.0)
            spent_pkr = item.get("spent_pkr", 0.0)
            pct = item.get("percentage_used") or item.get("utilization_percentage", 0.0)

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
        pacing_alerts = budget_report.get("pacing_alerts") or budget_report.get("pacing_alert_categories", [])
        for item in pacing_alerts:
            cat = item.get("category", "General")
            pct = item.get("percentage_used") or item.get("utilization_percentage", 0.0)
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
            desc_text = anom.get("description") or anom.get("explanation") or "Unusual spending pattern detected."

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
        overall_status = budget_report.get("overall_status", "no_budget")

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
