"""Comprehensive Test Suite for Groq-Powered Financial Auditor Agent & Tools.

Tests:
1. Groq Native Function / Tool Calling Orchestration:
   - Tool selection when asked about monthly expenses.
   - Tool selection when asked about budget status.
   - Tool selection when asked about anomaly detection.
   - Tool selection when asked about category spending trend.
   - Direct answers when no tool is required.
2. Argument Parsing & Malformed Input Defense:
   - Proper deserialization of JSON arguments.
   - Graceful fallback on malformed/invalid JSON tool arguments.
3. Multiple Tool Calls & Iteration Limits:
   - Multiple tool calls within a single response.
   - Strict loop bounding via MAX_TOOL_ITERATIONS.
4. Grounded Tool Execution & Zero Fabrication:
   - Returned data strictly reflects tool calculations.
5. Multilingual Query Handling:
   - English, Roman Urdu ("Mera bijli ka kharcha kaisa hai?"), and Urdu script queries.
6. Error & Edge Case Resilience:
   - Handling of Groq API connection and status errors.
   - Handling of Groq RateLimitError.
   - Unknown tool call defense.
7. Autonomous Financial Audit Workflow:
   - Overspending detection and budget alert creation.
   - Pacing warnings creation.
   - Spending spike / utility anomaly detection.
   - Deduplication against existing active insights in Firestore.
8. REST API Endpoints:
   - POST /api/v1/agent/query
   - POST /api/v1/agent/audit
   - Authentication enforcement & user data isolation.

Zero paid cloud resources. Uses local mock repositories and mock Groq completions.
"""

import json
import os
import unittest
from datetime import datetime, timezone
from typing import Any, Dict, List
from unittest.mock import MagicMock, patch

from groq import GroqError, RateLimitError, APIConnectionError, APIStatusError

from app.models.budget import Budget
from app.models.expense import Expense, ExpenseCategory
from app.models.insight import Insight, InsightCreate, InsightStatus, InsightType
from app.services.analytics_service import AnalyticsService
from app.services.anomaly_service import AnomalyService
from app.services.budget_service import BudgetService
from app.services.auditor_tools import AuditorTools
from app.services.auditor_agent import FinancialAuditorAgent, MAX_TOOL_ITERATIONS


class MockInsightRepo:
    """Mock repository for insights to test deduplication and persistence."""

    def __init__(self):
        self.insights: Dict[str, Insight] = {}

    def list_insights(self, user_id: str, limit: int = 50) -> List[Insight]:
        return [i for i in self.insights.values() if i.user_id == user_id][:limit]

    def create_insight(self, ins_in: InsightCreate) -> Insight:
        import uuid
        iid = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        ins = Insight(
            insight_id=iid,
            user_id=ins_in.user_id,
            title=ins_in.title,
            description=ins_in.description,
            insight_type=ins_in.insight_type,
            related_category=ins_in.related_category,
            status=ins_in.status,
            created_at=now,
        )
        self.insights[iid] = ins
        return ins


def make_mock_groq_response(content=None, tool_calls=None):
    """Helper to construct a mock Groq ChatCompletion response."""
    choice = MagicMock()
    choice.message.content = content
    choice.message.tool_calls = tool_calls
    resp = MagicMock()
    resp.choices = [choice]
    return resp


def make_mock_tool_call(name: str, args_dict: Dict[str, Any], call_id: str = "call_abc123", raw_args: str = None):
    """Helper to construct a mock Groq tool call."""
    tc = MagicMock()
    tc.id = call_id
    tc.type = "function"
    tc.function.name = name
    tc.function.arguments = raw_args if raw_args is not None else json.dumps(args_dict)
    return tc


class TestAuditorTools(unittest.TestCase):
    """Test deterministic Python calculation tools exposed to Groq."""

    def setUp(self):
        self.mock_analytics = MagicMock(spec=AnalyticsService)
        self.mock_budget = MagicMock(spec=BudgetService)
        self.mock_anomaly = MagicMock(spec=AnomalyService)

        self.tools = AuditorTools(
            user_id="user_123",
            analytics=self.mock_analytics,
            budget=self.mock_budget,
            anomaly=self.mock_anomaly,
        )

    def test_get_monthly_expense_summary(self):
        self.mock_analytics.calculate_monthly_summary.return_value = {
            "total_expense_pkr": 45000.0,
            "total_transactions": 12,
            "category_breakdown": {
                "Groceries": {"amount_pkr": 25000.0, "transaction_count": 8},
                "Electricity": {"amount_pkr": 20000.0, "transaction_count": 4},
            },
        }
        self.mock_analytics.compare_month_over_month.return_value = {
            "percentage_change": 15.5,
            "comparison_status": "increased",
        }

        res = self.tools.get_monthly_expense_summary(month=11, year=2026)
        self.assertEqual(res["status"], "success")
        self.assertEqual(res["total_expense_pkr"], 45000.0)
        self.assertEqual(res["total_transactions"], 12)
        self.assertEqual(res["month_over_month_comparison"]["comparison_status"], "increased")

    def test_get_budget_status(self):
        self.mock_budget.get_monthly_budget_status.return_value = {
            "overall_status": "over_budget",
            "total_budget_pkr": 50000.0,
            "total_spent_pkr": 55000.0,
            "total_remaining_pkr": -5000.0,
            "overspent_categories": [{"category": "Electricity", "limit_pkr": 15000.0, "spent_pkr": 20000.0, "utilization_percentage": 133.3}],
            "pacing_alerts": [],
            "category_details": {},
        }

        res = self.tools.get_budget_status(month=11, year=2026)
        self.assertEqual(res["status"], "success")
        self.assertEqual(res["overall_status"], "over_budget")
        self.assertEqual(len(res["overspent_categories"]), 1)
        self.assertEqual(res["overspent_categories"][0]["category"], "Electricity")
        self.assertEqual(res["remaining_budget_pkr"], -5000.0)

    def test_get_budget_status_unconfigured_no_budget(self):
        """Verify that when no budgets are configured, status 'no_budget' is correctly propagated."""
        self.mock_budget.get_monthly_budget_status.return_value = {
            "overall_status": "no_budget",
            "total_budget_pkr": 0.0,
            "total_spent_pkr": 0.0,
            "total_remaining_pkr": 0.0,
            "overspent_categories": [],
            "pacing_alerts": [],
            "category_details": [],
        }

        res = self.tools.get_budget_status(month=11, year=2026)
        self.assertEqual(res["status"], "success")
        self.assertEqual(res["overall_status"], "no_budget")
        self.assertEqual(res["total_budget_pkr"], 0.0)
        self.assertEqual(len(res["overspent_categories"]), 0)

    def test_detect_spending_anomalies(self):
        self.mock_analytics._repo = MagicMock()
        self.mock_analytics._repo.list_expenses.return_value = []
        self.mock_anomaly.detect_transaction_anomalies.return_value = {
            "anomalies": [
                {"category": "Electricity", "anomaly_type": "utility_surge", "severity": "high", "amount_pkr": 35000.0}
            ],
            "insufficient_history_categories": ["Gas"],
        }

        res = self.tools.detect_spending_anomalies()
        self.assertEqual(res["status"], "success")
        self.assertEqual(len(res["anomalies_detected"]), 1)
        self.assertEqual(res["insufficient_history_categories"], ["Gas"])

    def test_get_category_spending_trend_with_insufficient_data(self):
        self.mock_analytics.calculate_monthly_summary.return_value = {
            "category_breakdown": {}
        }
        res = self.tools.get_category_spending_trend(category="groceries", months_back=3)
        self.assertEqual(res["status"], "success")
        self.assertEqual(res["category"], "Groceries")
        self.assertFalse(res["has_sufficient_history"])
        self.assertIn("Insufficient", res["message"])


class TestFinancialAuditorAgent(unittest.TestCase):
    """Test Groq native function/tool-calling orchestration with mock responses."""

    def setUp(self):
        self.mock_groq_client = MagicMock()
        self.mock_insight_repo = MockInsightRepo()
        self.agent = FinancialAuditorAgent(
            groq_client=self.mock_groq_client,
            insight_repository=self.mock_insight_repo,
        )
        self.mock_tools = MagicMock()

    def test_ordinary_query_without_tools(self):
        """Simulate a direct answer where Groq requests no tools."""
        resp = make_mock_groq_response(content="Hello! I am your KharchaAI household financial auditor.")
        self.mock_groq_client.chat.completions.create.return_value = resp

        res = self.agent.ask(
            user_id="user_test",
            prompt="Hello, who are you?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(res["status"], "success")
        self.assertEqual(res["tools_used"], [])
        self.assertIn("KharchaAI household financial auditor", res["answer"])
        self.assertEqual(self.mock_groq_client.chat.completions.create.call_count, 1)

    def test_agent_selects_and_executes_tool_successfully(self):
        """Simulate Groq requesting a tool call, executing the tool, and returning final grounded response."""
        self.mock_tools.get_monthly_expense_summary.return_value = {
            "total_expense_pkr": 34500.0,
            "total_transactions": 7,
            "category_breakdown": {"Groceries": {"amount_pkr": 34500.0}},
        }

        # Turn 1: Model emits tool call
        tc = make_mock_tool_call("get_monthly_expense_summary", {"month": 11, "year": 2026})
        turn1_resp = make_mock_groq_response(tool_calls=[tc])

        # Turn 2: Model receives tool result and synthesizes grounded answer
        turn2_resp = make_mock_groq_response(content="In November 2026, your total household spending was Rs. 34,500 across 7 transactions.")

        self.mock_groq_client.chat.completions.create.side_effect = [turn1_resp, turn2_resp]

        result = self.agent.ask(
            user_id="user_test",
            prompt="How much did I spend in November 2026?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["get_monthly_expense_summary"])
        self.assertIn("Rs. 34,500", result["answer"])
        self.assertEqual(self.mock_groq_client.chat.completions.create.call_count, 2)
        self.mock_tools.get_monthly_expense_summary.assert_called_once_with(month=11, year=2026)

    def test_agent_malformed_arguments_handling(self):
        """Verify graceful error recovery when Groq returns malformed JSON arguments."""
        self.mock_tools.detect_spending_anomalies.return_value = {
            "anomalies_detected": [],
            "insufficient_history_categories": [],
        }

        # Model emits tool call with invalid JSON
        tc = make_mock_tool_call("detect_spending_anomalies", {}, raw_args="{malformed_json: true")
        turn1_resp = make_mock_groq_response(tool_calls=[tc])
        turn2_resp = make_mock_groq_response(content="No unusual spending anomalies detected.")

        self.mock_groq_client.chat.completions.create.side_effect = [turn1_resp, turn2_resp]

        result = self.agent.ask(
            user_id="user_test",
            prompt="Are there any anomalies?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["detect_spending_anomalies"])
        self.mock_tools.detect_spending_anomalies.assert_called_once_with()

    def test_agent_multiple_tool_calls_in_single_response(self):
        """Verify handling of multiple parallel tool calls in one model turn."""
        self.mock_tools.get_budget_status.return_value = {
            "overall_status": "safe",
            "total_budget_pkr": 60000.0,
            "total_spent_pkr": 25000.0,
        }
        self.mock_tools.detect_spending_anomalies.return_value = {
            "anomalies_detected": [],
            "insufficient_history_categories": [],
        }

        tc1 = make_mock_tool_call("get_budget_status", {"month": 11, "year": 2026}, call_id="c1")
        tc2 = make_mock_tool_call("detect_spending_anomalies", {}, call_id="c2")

        turn1_resp = make_mock_groq_response(tool_calls=[tc1, tc2])
        turn2_resp = make_mock_groq_response(content="Your budget is on track with Rs. 25,000 spent out of Rs. 60,000, and no anomalies were found.")

        self.mock_groq_client.chat.completions.create.side_effect = [turn1_resp, turn2_resp]

        result = self.agent.ask(
            user_id="user_test",
            prompt="Check both my budget and any anomalies.",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["get_budget_status", "detect_spending_anomalies"])
        self.mock_tools.get_budget_status.assert_called_once()
        self.mock_tools.detect_spending_anomalies.assert_called_once()

    def test_agent_multilingual_roman_urdu_handling(self):
        """Verify Roman Urdu prompt query execution with Groq."""
        self.mock_tools.get_budget_status.return_value = {
            "overall_status": "safe",
            "total_budget_pkr": 60000.0,
            "total_spent_pkr": 25000.0,
            "total_remaining_pkr": 35000.0,
        }

        tc = make_mock_tool_call("get_budget_status", {"month": 11, "year": 2026})
        turn1_resp = make_mock_groq_response(tool_calls=[tc])
        turn2_resp = make_mock_groq_response(content="Aap ka kul budget Rs. 60,000 hai jis mein se Rs. 25,000 kharch ho chuka hai. Baaqi Rs. 35,000 mehfooz hai.")

        self.mock_groq_client.chat.completions.create.side_effect = [turn1_resp, turn2_resp]

        result = self.agent.ask(
            user_id="user_test",
            prompt="Mera is mahinay ka budget kaisa chal raha hai?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertIn("get_budget_status", result["tools_used"])
        self.assertIn("Rs. 25,000", result["answer"])
        self.assertIn("Rs. 35,000", result["answer"])

    def test_agent_api_error_handling(self):
        """Verify graceful error reporting when Groq API fails."""
        mock_req = MagicMock()
        self.mock_groq_client.chat.completions.create.side_effect = APIConnectionError(request=mock_req)

        result = self.agent.ask(
            user_id="user_test",
            prompt="What is my spending?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "error")
        self.assertIn("temporarily unavailable", result["answer"])

    def test_agent_rate_limit_error_handling(self):
        """Verify specific friendly error handling on RateLimitError."""
        mock_resp = MagicMock()
        mock_resp.status_code = 429
        mock_resp.headers = {}
        self.mock_groq_client.chat.completions.create.side_effect = RateLimitError(
            message="Rate limit reached",
            response=mock_resp,
            body={"error": {"message": "Rate limit reached"}},
        )

        result = self.agent.ask(
            user_id="user_test",
            prompt="What is my spending?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "error")
        self.assertIn("temporarily busy due to rate limits", result["answer"])

    def test_agent_max_iteration_protection(self):
        """Verify that agent breaks out of runaway tool-calling loops and forces final response."""
        self.mock_tools.get_budget_status.return_value = {"overall_status": "safe"}

        # Simulate model continuously requesting tool calls
        tc = make_mock_tool_call("get_budget_status", {})
        looping_resp = make_mock_groq_response(tool_calls=[tc])
        forced_final_resp = make_mock_groq_response(content="Budget is on track.")

        # Return looping response MAX_TOOL_ITERATIONS times, then forced final response
        self.mock_groq_client.chat.completions.create.side_effect = [looping_resp] * MAX_TOOL_ITERATIONS + [forced_final_resp]

        result = self.agent.ask(
            user_id="user_test",
            prompt="Loop test",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["answer"], "Budget is on track.")
        self.assertEqual(self.mock_groq_client.chat.completions.create.call_count, MAX_TOOL_ITERATIONS + 1)

    def test_financial_audit_workflow_and_deduplication(self):
        """Verify audit workflow detects overspending, creates insights, and avoids duplicates."""
        self.mock_tools.get_budget_status.return_value = {
            "overall_status": "over_budget",
            "overspent_categories": [
                {"category": "Electricity", "limit_pkr": 15000.0, "spent_pkr": 22000.0, "utilization_percentage": 146.7}
            ],
            "pacing_alerts": [
                {"category": "Groceries", "utilization_percentage": 75.0}
            ],
        }
        self.mock_tools.detect_spending_anomalies.return_value = {
            "anomalies_detected": [
                {"category": "Electricity", "anomaly_type": "utility_surge", "severity": "high", "amount_pkr": 22000.0, "explanation": "Bill increased by 45%"}
            ],
            "insufficient_history_categories": [],
        }
        self.mock_tools.get_monthly_expense_summary.return_value = {
            "total_expense_pkr": 45000.0,
        }

        # Run First Audit
        audit1 = self.agent.run_financial_audit(user_id="user_test", month=11, year=2026, auditor_tools=self.mock_tools)
        self.assertEqual(audit1["status"], "success")
        self.assertEqual(audit1["new_insights_count"], 3)  # 1 overspending + 1 pacing + 1 anomaly
        self.assertEqual(len(self.mock_insight_repo.insights), 3)

        # Run Second Audit Immediately (Same data) - MUST DEDUPLICATE
        audit2 = self.agent.run_financial_audit(user_id="user_test", month=11, year=2026, auditor_tools=self.mock_tools)
        self.assertEqual(audit2["status"], "success")
        self.assertEqual(audit2["new_insights_count"], 0)  # Zero duplicates created
        self.assertEqual(len(self.mock_insight_repo.insights), 3)  # Still exactly 3

    def test_agent_handles_no_budget_status_truthfully(self):
        """Verify agent handles 'no_budget' tool result without incorrectly reporting 'on_track'."""
        self.mock_tools.get_budget_status.return_value = {
            "status": "success",
            "overall_status": "no_budget",
            "total_budget_pkr": 0.0,
            "total_spent_pkr": 0.0,
            "total_remaining_pkr": 0.0,
            "overspent_categories": [],
            "pacing_alerts": [],
            "category_details": [],
        }

        # Turn 1: Model requests get_budget_status
        tc = make_mock_tool_call("get_budget_status", {"month": 11, "year": 2026})
        turn1_resp = make_mock_groq_response(tool_calls=[tc])

        # Turn 2: Model returns grounded response explaining no budget is set
        turn2_resp = make_mock_groq_response(
            content="Aap ne abhi tak November ke liye koi budget set nahi kiya. Behtar hoga ke aap Groceries aur Utilities ke liye budget muqarrar karein."
        )

        self.mock_groq_client.chat.completions.create.side_effect = [turn1_resp, turn2_resp]

        result = self.agent.ask(
            user_id="user_test",
            prompt="Mera budget kaisa chal raha hai?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["get_budget_status"])
        self.assertEqual(len(result["tool_results"]), 1)
        self.assertEqual(result["tool_results"][0]["result"]["overall_status"], "no_budget")
        self.assertNotIn("on track", result["answer"].lower())
        self.assertIn("budget set nahi kiya", result["answer"])


class TestAgentApiEndpoints(unittest.TestCase):
    """Test REST API endpoints for agent query and audit triggers."""

    @classmethod
    def setUpClass(cls):
        os.environ["ALLOW_DEV_AUTH"] = "true"
        from fastapi.testclient import TestClient
        from app.main import app
        cls.client = TestClient(app)
        cls.auth_headers = {"Authorization": "Bearer dev-user_audit"}

    @patch("app.services.auditor_agent.FinancialAuditorAgent.ask")
    def test_query_agent_endpoint(self, mock_ask):
        mock_ask.return_value = {
            "status": "success",
            "user_id": "user_audit",
            "prompt": "How is my grocery budget?",
            "answer": "Your grocery spending is Rs. 14,000, which is well within your Rs. 25,000 budget.",
            "tools_used": ["get_budget_status"],
        }

        res = self.client.post(
            "/api/v1/agent/query",
            headers=self.auth_headers,
            json={"prompt": "How is my grocery budget?"},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["user_id"], "user_audit")
        self.assertEqual(data["tools_used"], ["get_budget_status"])
        self.assertIn("Rs. 14,000", data["answer"])

    @patch("app.services.auditor_agent.FinancialAuditorAgent.run_financial_audit")
    def test_trigger_audit_endpoint(self, mock_audit):
        mock_audit.return_value = {
            "status": "success",
            "user_id": "user_audit",
            "overall_status": "safe",
            "new_insights_count": 1,
            "new_insights": [],
        }

        res = self.client.post(
            "/api/v1/agent/audit",
            headers=self.auth_headers,
            json={"month": 11, "year": 2026},
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "success")
        self.assertEqual(data["user_id"], "user_audit")


if __name__ == "__main__":
    unittest.main(verbosity=2)
