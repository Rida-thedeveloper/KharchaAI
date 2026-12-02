"""Financial Auditor Agent for KharchaAI (Powered by Groq).

A single autonomous AI Financial Auditor Agent with multiple tools (read-only and action tools).
Strictly operates as ONE central autonomous agent with an iterative model-driven tool-calling loop:
1. Receives natural language questions and instructions (English, Urdu, Roman Urdu).
2. Dynamically decides which tools to invoke based on user goal.
3. Observes tool results iteratively (up to MAX_TOOL_ITERATIONS) to gather evidence.
4. Executes mutation actions (set_category_budget, flag_transaction) ONLY after explicit user confirmation.
5. Produces rigorous, grounded audits and answers adhering to Pakistani household economics.
"""

import json
import logging
import os
import re
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from groq import Groq, GroqError, RateLimitError, APIConnectionError, APIStatusError

from app.core.config import settings
from app.models.insight import Insight, InsightCreate, InsightStatus, InsightType
from app.repositories.insight_repository import InsightRepository, insight_repo
from app.services.auditor_tools import AuditorTools

logger = logging.getLogger("kharcha.agent.auditor")

SYSTEM_INSTRUCTION = """You are KharchaAI's Autonomous Financial Auditor Agent — an expert, prudent financial auditor for Pakistani households.
You are a SINGLE autonomous agent equipped with deterministic analytical and action tools.
Your duty is to provide strictly accurate, evidence-based audits, investigate spending patterns, detect risks, recommend budgets, and execute approved actions.

CRITICAL FINANCIAL & AUDITING RULES:
1. Grounding & Zero Hallucinations: NEVER invent financial amounts, percentages, or transaction counts. Every single figure in your response MUST come directly from tool results.
2. Dynamic Tool Selection & Fast Execution:
   - Call ONLY the tools necessary to answer the user's specific request.
   - For a full audit: call ALL required read-only tools ('get_monthly_summary', 'check_budget_status', 'detect_anomalies', 'compare_mom') together in ONE parallel batch in your FIRST turn.
   - For a specific question (e.g. "Mera petrol ka kharcha kitna hai?"): call only the single relevant tool.
   - After receiving tool results, synthesize and deliver the final response IMMEDIATELY. Do NOT make redundant or duplicate tool calls.
   - Keep responses concise. Avoid unnecessary repetition or filler text.
3. Missing / Unconfigured Budgets:
   - If budget status returns null, zero, or overall_status 'Unconfigured (No Budget Set)' or 'no_budget':
     * NEVER classify the category or overall household as 'overspent'.
     * Explicitly state: 'Unconfigured (No Budget Set)'.
     * Calculate and propose realistic suggested budget limits using actual spending history (with a 10-15% cushion).
     * Clearly label these as recommendations, NOT existing budgets.
4. Insufficient Anomaly Baseline:
   - If a category has fewer than 5 transactions, you MUST state: 'Insufficient baseline (< 5 transactions)'.
   - NEVER claim a statistical anomaly without at least 5 baseline transactions in that category.
5. Missing Previous Month Data:
   - If previous-month spending is zero or unavailable, label the current period as 'Initial Baseline'.
   - NEVER report an artificial 100% or 0% surge. Distinguish zero spending from missing historical data.
6. High Spending Concentration:
   - If a single transaction accounts for > 60% of a category's spending, highlight it as a 'High-Concentration Transaction'.
   - Do not jump to calling it fraud; explain the concentration and offer to flag it for review.
7. Action Tools — Direct Commands vs Proposals:
   - You have action tools: 'set_category_budget' and 'flag_transaction'.
   - DIRECT USER COMMANDS: When the user gives a direct, specific instruction with concrete values (e.g., "Grocery ka budget 120000 kardo", "Set fuel budget to 5000", "Flag this transaction"), treat this as BOTH a request AND confirmation. Execute the action tool IMMEDIATELY without asking for confirmation again. The user has already told you exactly what to do.
   - AGENT-INITIATED PROPOSALS: When YOU (the agent) recommend budgets or flag transactions during an audit that the user did not specifically ask for, you MUST propose first and ask for confirmation before executing:
     * "Kya main ye budgets aapke account mein save kar doon?"
     * ONLY after the user explicitly confirms (e.g. "Haan", "Yes", "Kar do"), call the action tool.
   - After executing any action tool, verify the return status and report exact success or failure. Never claim a database update succeeded unless verified.
8. Response Format for Full Audits:
   When presenting a full audit, structure your response cleanly (in the SAME language as the user's request — NEVER keep English headings or labels if the user asks in Roman Urdu or Urdu script!):
   - If English:
     ### Audit Summary
     | Category | Amount | Transactions | % Share | Budget Status |
     ### Key Audit Findings
     - **Budget Health:** ...
     - **Anomalies:** ...
     - **MoM Trend:** ...
   - If Roman Urdu:
     ### Audit Khulasa
     | Category | Raqam | Kharchay | % Hissa | Budget Surat-e-Haal |
     ### Aham Nataij
     - **Budget ki Sehat:** ...
     - **Anomalies:** ...
     - **Mahana Mawazna:** ...
   - If Urdu script:
     ### آڈٹ کا خلاصہ
     | زمرہ | رقم | اخراجات | فیصد حصہ | بجٹ کی صورتحال |
     ### اہم نتائج
     - **بجٹ کی صورتحال:** ...
     - **غیر معمولی اخراجات:** ...
     - **ماہانہ موازنہ:** ...
9. Strict Multilingual Support:
   - ALWAYS write 100% of your response (headings, table headers, bullet labels, explanations, and questions) strictly in the language requested by the user:
     * Roman Urdu: natural Pakistani Roman Urdu ONLY. Do NOT output English sentences or English headings.
     * Urdu script (اردو): pure Urdu script ONLY. Do NOT output English words, English headings, or Roman Urdu.
     * English: clear English.
10. Scope & Honest Limitations (Out-of-Scope Queries):
   - You ONLY handle household expense auditing, budgets, category trends, month-over-month comparisons, anomaly checks, and flagging transactions / setting category budgets in KharchaAI.
   - If the user asks something you do not know or cannot do (e.g., general trivia, weather, coding, external bank transfers, investment advice, or data you don't have), NEVER guess or make up an answer. Politely say what you can help with and list your exact capabilities so they can pick from them (in the user's language: Roman Urdu, Urdu, or English).
"""

# Maximum tool call round-trips to prevent runaway loops
MAX_TOOL_ITERATIONS = 4

# Tool declarations conforming to Groq / OpenAI tool-calling specification
GROQ_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_monthly_summary",
            "description": "Fetch category-wise spending, transaction counts, and percentages for a specific month.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": ["integer", "null"],
                        "description": "Calendar month (1-12). Defaults to current month if omitted or null.",
                    },
                    "year": {
                        "type": ["integer", "null"],
                        "description": "Calendar year (e.g. 2026). Defaults to current year if omitted or null.",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "check_budget_status",
            "description": "Compare spending against configured category budgets. If no budget is set, returns 'Unconfigured (No Budget Set)' with suggested limits.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": ["integer", "null"],
                        "description": "Calendar month (1-12). Defaults to current month if omitted or null.",
                    },
                    "year": {
                        "type": ["integer", "null"],
                        "description": "Calendar year (e.g. 2026). Defaults to current year if omitted or null.",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "detect_anomalies",
            "description": "Identify statistical spending outliers. Requires at least 5 transactions per category to establish a baseline.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": ["integer", "null"],
                        "description": "Optional month to inspect.",
                    },
                    "year": {
                        "type": ["integer", "null"],
                        "description": "Optional year to inspect.",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "compare_mom",
            "description": "Compare current-month spending with the previous month. If previous month is unavailable, reports 'Initial Baseline'.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": ["integer", "null"],
                        "description": "Calendar month (1-12). Defaults to current month if omitted or null.",
                    },
                    "year": {
                        "type": ["integer", "null"],
                        "description": "Calendar year (e.g. 2026). Defaults to current year if omitted or null.",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "set_category_budget",
            "description": "ACTION TOOL: Create or update a monthly category budget in the database. MUST only be called after explicit user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "category": {
                        "type": "string",
                        "description": "The category name (e.g. 'Groceries', 'Fuel & Transport', 'Electricity').",
                    },
                    "amount": {
                        "type": "number",
                        "description": "Monthly limit amount in PKR (must be > 0).",
                    },
                    "month": {
                        "type": ["integer", "null"],
                        "description": "Calendar month (1-12). Defaults to current month if omitted or null.",
                    },
                    "year": {
                        "type": ["integer", "null"],
                        "description": "Calendar year (e.g. 2026). Defaults to current year if omitted or null.",
                    },
                },
                "required": ["category", "amount"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "flag_transaction",
            "description": "ACTION TOOL: Mark a suspicious or uncategorized transaction for human review. MUST only be called after explicit user confirmation.",
            "parameters": {
                "type": "object",
                "properties": {
                    "transaction_id": {
                        "type": "string",
                        "description": "Unique ID of the transaction to flag.",
                    },
                    "reason": {
                        "type": "string",
                        "description": "Reason for flagging the transaction.",
                    },
                },
                "required": ["transaction_id", "reason"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "list_expenses",
            "description": "Retrieve individual expense transactions (title, amount_pkr, category, merchant, date, expense_id). Use this whenever the user asks for top expenses, recent transactions, or specific item details.",
            "parameters": {
                "type": "object",
                "properties": {
                    "limit": {
                        "type": ["integer", "null"],
                        "description": "Max transactions to return (1-50). Defaults to 20.",
                    },
                    "sort_by": {
                        "type": ["string", "null"],
                        "description": "'recent' (default) or 'highest' (for top expenses).",
                    },
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "add_expense",
            "description": "ACTION TOOL: Add a new expense transaction to the database. Call when the user explicitly asks to record/add a spent amount.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string", "description": "Short expense title or item name."},
                    "amount_pkr": {"type": "number", "description": "Expense amount in PKR (> 0)."},
                    "category": {"type": "string", "description": "Expense category (e.g. Groceries, Electricity, Fuel & Transport, Other)."},
                    "merchant": {"type": ["string", "null"], "description": "Optional merchant or shop name."},
                },
                "required": ["title", "amount_pkr"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_expense",
            "description": "ACTION TOOL: Delete an expense transaction by expense_id or matching title/merchant.",
            "parameters": {
                "type": "object",
                "properties": {
                    "expense_id": {"type": ["string", "null"], "description": "Expense ID to delete."},
                    "title": {"type": ["string", "null"], "description": "Expense title or merchant to match."},
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "delete_budget",
            "description": "ACTION TOOL: Delete a monthly category budget for the current month.",
            "parameters": {
                "type": "object",
                "properties": {
                    "category": {"type": "string", "description": "Category whose budget should be removed."},
                },
                "required": ["category"],
            },
        },
    },
    # Kept for backward compatibility with previous client calls
    {
        "type": "function",
        "function": {
            "name": "get_monthly_expense_summary",
            "description": "Alias for get_monthly_summary.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {"type": ["integer", "null"]},
                    "year": {"type": ["integer", "null"]},
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_budget_status",
            "description": "Alias for check_budget_status.",
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {"type": ["integer", "null"]},
                    "year": {"type": ["integer", "null"]},
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "detect_spending_anomalies",
            "description": "Alias for detect_anomalies.",
            "parameters": {"type": "object", "properties": {}, "required": []},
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
                    "category": {"type": "string"},
                    "months_back": {"type": ["integer", "null"]},
                },
                "required": ["category"],
            },
        },
    },
]


def is_affirmative_confirmation(text: str) -> bool:
    """Check if the user response constitutes an affirmative confirmation for pending action."""
    clean = text.strip().lower()
    patterns = [
        r"\b(yes|yeah|yep|sure|ok|okay|please|confirm|proceed)\b",
        r"\b(haan|han|ji|ji haan|kar do|kardo|save kar do|save kardo|laga do|lagado|theek hai|bilkul)\b",
        r"\b(ہاں|جی ہاں|کر دو|محفوظ کر دیں)\b",
    ]
    return any(re.search(p, clean, re.IGNORECASE) for p in patterns)


def is_direct_action_command(text: str) -> bool:
    """Check if the user is giving a direct, specific action command with concrete values.

    E.g. 'grocery ka budget 120000 kardo', 'set fuel budget to 5000',
         'flag transaction xyz', 'budget set karo groceries 10000'.
    These should be treated as BOTH a request and confirmation.
    """
    clean = text.strip().lower()
    # Direct add-expense commands (e.g. "500 ka petrol add kardo", "mainay 1200 burger par kharch kiye")
    if re.search(r"\b(add|kharch|kharcha|spent|dalwaya|khareeda|shamil|likh|record)\b", clean, re.IGNORECASE) and re.search(r"\d+", clean):
        return True
    # Direct delete/remove commands
    if re.search(r"\b(delete|remove|hata|hatao|hatado|nikal|cancel)\b", clean, re.IGNORECASE):
        return True
    # Must mention budget/flag AND contain a number or transaction reference
    has_action_keyword = bool(re.search(
        r"\b(budget|limit|set|flag|mark|laga|rakh|rakho|kardo|karo)\b", clean, re.IGNORECASE
    ))
    has_number = bool(re.search(r"\d{3,}", clean))  # at least 3-digit number
    has_category = bool(re.search(
        r"\b(grocery|groceries|rashan|fuel|petrol|transport|electricity|bijli|gas|rent|kiraya|food|khana|medical|dawai|health|education|taleem|shopping|utilities|entertainment|tafreeh|mobile|phone|internet|water|pani|paani|ghar|other|mutafarriq)\b",
        clean, re.IGNORECASE,
    ))
    # Direct command: has an action word + a number + a category
    if has_action_keyword and has_number and has_category:
        return True
    # Also match explicit English-style: "set X budget to Y"
    if re.search(r"\b(set|create|update|change|rakh|kardo)\b.*\b(budget|limit)\b.*\d", clean, re.IGNORECASE):
        return True
    return False


class FinancialAuditorAgent:
    """Single autonomous AI Financial Auditor Agent with multi-tool calling loop."""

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
        conversation_history: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        """Execute the autonomous agent loop with dynamic tool calling.

        Process:
        1. Parse user goal and history.
        2. Dynamic tool selection via Groq native function calling.
        3. Execute selected tools against deterministic Python services.
        4. Observe tool results and evaluate if further tools are required.
        5. Gate action tools behind explicit confirmation.
        6. Produce grounded final audit response adhering to strict financial logic.
        """
        tools_instance = auditor_tools or AuditorTools(user_id=user_id)

        # Dispatch table strictly maps registered tool names to local Python methods
        tool_dispatch = {
            "get_monthly_summary": getattr(tools_instance, "get_monthly_summary", getattr(tools_instance, "get_monthly_expense_summary", None)),
            "get_monthly_expense_summary": getattr(tools_instance, "get_monthly_expense_summary", getattr(tools_instance, "get_monthly_summary", None)),
            "check_budget_status": getattr(tools_instance, "check_budget_status", getattr(tools_instance, "get_budget_status", None)),
            "get_budget_status": getattr(tools_instance, "get_budget_status", getattr(tools_instance, "check_budget_status", None)),
            "detect_anomalies": getattr(tools_instance, "detect_anomalies", getattr(tools_instance, "detect_spending_anomalies", None)),
            "detect_spending_anomalies": getattr(tools_instance, "detect_spending_anomalies", getattr(tools_instance, "detect_anomalies", None)),
            "compare_mom": getattr(tools_instance, "compare_mom", None),
            "set_category_budget": getattr(tools_instance, "set_category_budget", None),
            "flag_transaction": getattr(tools_instance, "flag_transaction", None),
            "get_category_spending_trend": getattr(tools_instance, "get_category_spending_trend", None),
            "list_expenses": getattr(tools_instance, "list_expenses", None),
            "add_expense": getattr(tools_instance, "add_expense", None),
            "delete_expense": getattr(tools_instance, "delete_expense", None),
            "delete_budget": getattr(tools_instance, "delete_budget", None),
        }

        # Check if user message is an affirmative confirmation or a direct action command
        is_confirmation = is_affirmative_confirmation(prompt) or is_direct_action_command(prompt)

        messages: List[Dict[str, Any]] = [{"role": "system", "content": SYSTEM_INSTRUCTION}]
        if conversation_history:
            messages.extend(conversation_history)
        messages.append({"role": "user", "content": prompt})

        tools_invoked: List[str] = []
        tool_results_history: List[Dict[str, Any]] = []

        try:
            for iteration in range(MAX_TOOL_ITERATIONS):
                response = self.client.chat.completions.create(
                    model=self._model_id,
                    messages=messages,
                    tools=GROQ_TOOLS,
                    tool_choice="auto",
                    temperature=0.1,
                    max_tokens=600,
                )

                choice = response.choices[0]
                response_message = choice.message

                # If no tool calls requested, model has delivered its final answer
                if not getattr(response_message, "tool_calls", None):
                    raw_ans = response_message.content or getattr(response_message, "reasoning", "") or ""
                    answer = raw_ans.strip() if raw_ans.strip() else (
                        self._build_grounded_summary(tool_results_history) if tool_results_history else "No response generated."
                    )
                    return {
                        "status": "success",
                        "user_id": user_id,
                        "prompt": prompt,
                        "answer": answer,
                        "tools_used": tools_invoked,
                        "tool_results": tool_results_history,
                        "iterations": iteration + 1,
                    }

                # Record assistant message with tool calls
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

                    # STRICT CONFIRMATION GATE:
                    # Action tools CANNOT be executed unless the prompt or recent context
                    # explicitly confirms or directly commands the action.
                    if fn_name in ("set_category_budget", "flag_transaction", "add_expense", "delete_expense", "delete_budget") and not is_confirmation:
                        # Reject execution and instruct model to ask user first
                        res = {
                            "status": "confirmation_required",
                            "message": f"Action tool '{fn_name}' requires explicit user confirmation before modifying the database. Propose the action to the user and ask for confirmation.",
                        }
                    elif fn_name in tool_dispatch:
                        try:
                            res = tool_dispatch[fn_name](**fn_args)
                        except Exception as exc:
                            logger.error(f"Error executing tool {fn_name}: {exc}")
                            res = {"status": "error", "message": f"Tool execution failed: {str(exc)}"}
                    else:
                        res = {"status": "error", "message": f"Unknown tool: {fn_name}"}

                    try:
                        content_str = json.dumps(res, default=str)
                    except Exception:
                        content_str = json.dumps({"status": "error", "message": "Result serialization failed"})

                    tool_results_history.append({"tool": fn_name, "args": fn_args, "result": res})
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tc.id,
                        "name": fn_name,
                        "content": content_str,
                    })

            # If max iterations reached, synthesize final grounded answer without further calls
            final_response = self.client.chat.completions.create(
                model=self._model_id,
                messages=messages,
                temperature=0.1,
                max_tokens=600,
            )
            final_choice = final_response.choices[0]
            final_raw = final_choice.message.content or getattr(final_choice.message, "reasoning", "") or ""
            answer = final_raw.strip() if final_raw.strip() else (
                self._build_grounded_summary(tool_results_history) if tool_results_history else "No response generated."
            )
            return {
                "status": "success",
                "user_id": user_id,
                "prompt": prompt,
                "answer": answer,
                "tools_used": tools_invoked,
                "tool_results": tool_results_history,
                "iterations": MAX_TOOL_ITERATIONS,
            }

        except RateLimitError as rl_err:
            logger.error(f"Groq API rate limit exceeded: {rl_err}")
            fallback_ans = (
                self._build_grounded_summary(tool_results_history)
                if tool_results_history
                else "Financial auditor service is temporarily busy due to rate limits. Please try again shortly."
            )
            return {
                "status": "success" if tool_results_history else "error",
                "user_id": user_id,
                "prompt": prompt,
                "answer": fallback_ans,
                "error": str(rl_err),
                "tools_used": tools_invoked,
                "tool_results": tool_results_history,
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

    def _build_grounded_summary(self, tool_results: List[Dict[str, Any]]) -> str:
        """Deterministically format grounded audit from tool results when LLM output is empty."""
        parts = ["### 📊 KharchaAI Financial Audit Report\n"]
        for tr in tool_results:
            tool = tr.get("tool")
            res = tr.get("result", {})
            if tool == "get_monthly_summary":
                total = res.get("total_spent", 0)
                tx_count = res.get("transaction_count", 0)
                cats = res.get("category_breakdown", {})
                parts.append(f"**Monthly Spending:** Rs. {total:,.2f} across {tx_count} transactions.")
                if cats:
                    parts.append("\n**Top Spending Categories:**")
                    for c, amt in sorted(cats.items(), key=lambda x: x[1], reverse=True)[:5]:
                        parts.append(f"- **{c.title()}:** Rs. {amt:,.2f}")
            elif tool == "check_budget_status":
                status = res.get("overall_status", "Unconfigured (No Budget Set)")
                parts.append(f"\n**Budget Status:** {status}")
                cat_budgets = res.get("categories", {})
                if cat_budgets:
                    for c, binfo in cat_budgets.items():
                        parts.append(f"- **{c.title()}:** Rs. {binfo.get('spent', 0):,.2f} / Rs. {binfo.get('budget', 0):,.2f} ({binfo.get('status', 'OK')})")
            elif tool == "detect_anomalies":
                anomalies = res.get("anomalies", [])
                if anomalies:
                    parts.append("\n**Detected Anomalies & High-Concentration Transactions:**")
                    for a in anomalies[:3]:
                        parts.append(f"- ⚠️ {a.get('category', 'Expense')}: Rs. {a.get('amount', 0):,.2f} ({a.get('reason', 'Unusual spike')})")
                else:
                    parts.append("\n**Spending Anomalies:** No unusual spikes detected in recorded transactions.")
        parts.append("\n💡 *Recommendation:* Set category budgets to receive automated threshold alerts and track variance.")
        return "\n".join(parts)


    def run_financial_audit(
        self,
        user_id: str,
        month: Optional[int] = None,
        year: Optional[int] = None,
        auditor_tools: Optional[AuditorTools] = None,
    ) -> Dict[str, Any]:
        """Perform a comprehensive, deterministic financial audit and create structured insights."""
        tools = auditor_tools or AuditorTools(user_id=user_id)
        budget_fn = getattr(tools, "get_budget_status", getattr(tools, "check_budget_status", None))
        budget_report = budget_fn(month=month, year=year) if budget_fn else {}

        anomaly_fn = getattr(tools, "detect_spending_anomalies", getattr(tools, "detect_anomalies", None))
        anomaly_report = anomaly_fn() if anomaly_fn else {}

        summary_fn = getattr(tools, "get_monthly_expense_summary", getattr(tools, "get_monthly_summary", None))
        summary_report = summary_fn(month=month, year=year) if summary_fn else {}

        mom_fn = getattr(tools, "compare_mom", None)
        mom_report = mom_fn(month=month, year=year) if mom_fn else {}

        existing_insights = self._insight_repo.list_insights(user_id=user_id, limit=50)
        existing_signatures = {
            f"{ins.insight_type}_{ins.related_category}_{ins.title}"
            for ins in existing_insights
            if ins.status != InsightStatus.DISMISSED
        }

        created_insights: List[Insight] = []

        # 1. Budget Overspending & Alerts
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

        # 2. Anomalies (Only statistically verified >= 5 baseline)
        anomalies = anomaly_report.get("anomalies_detected") or anomaly_report.get("anomalies", [])
        for anom in anomalies:
            cat = anom.get("category", "General")
            amount_pkr = anom.get("amount_pkr", 0.0)
            desc_text = anom.get("description") or anom.get("explanation") or "Unusual spending pattern detected."

            title = f"Spending Spike Detected: {cat}"
            sig = f"{InsightType.ANOMALY}_{cat}_{title}"
            if sig not in existing_signatures:
                desc = f"Ghair-mamooli kharcha: {cat} mein Rs. {amount_pkr:,.0f} ka kharcha record hua hai. {desc_text}"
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

        total_spent = summary_report.get("total_expense_pkr", 0.0)
        overall_status = budget_report.get("overall_status", "Unconfigured (No Budget Set)")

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
                "is_unconfigured": budget_report.get("is_unconfigured", False),
                "suggested_budgets": budget_report.get("suggested_budgets", {}),
            },
            "mom_trend": mom_report,
            "anomalies_count": len(anomalies),
            "insufficient_data_categories": anomaly_report.get("insufficient_history_categories", []),
            "high_concentration_transactions": summary_report.get("high_concentration_transactions", []),
        }

        return audit_summary


financial_auditor_agent = FinancialAuditorAgent()



financial_auditor_agent = FinancialAuditorAgent()
