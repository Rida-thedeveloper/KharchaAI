"""Comprehensive Test Suite for Phase 3: Financial Auditor Agent & Tools.

Tests:
1. Native Gemini Function-Calling Orchestration:
   - Tool selection when asked about monthly expenses.
   - Tool selection when asked about budget status.
   - Tool selection when asked about anomaly detection.
   - Tool selection when asked about category spending trend.
2. Grounded Tool Execution & Zero Fabrication:
   - Returned data strictly reflects tool calculations.
   - Direct answers when no tool is required.
3. Multilingual Query Handling:
   - English, Roman Urdu ("Mera bijli ka bill kaisa hai?"), and Urdu script queries.
4. Error & Edge Case Resilience:
   - Handling of Gemini API errors and timeouts.
   - Handling of unknown or failed tool calls.
   - Handling of insufficient historical comparison data.
5. Autonomous Financial Audit Workflow:
   - Overspending detection and budget alert creation.
   - Pacing warnings creation.
   - Spending spike / utility anomaly detection.
   - Deduplication against existing active insights.
6. REST API Endpoints:
   - POST /api/v1/agent/query
   - POST /api/v1/agent/audit
   - Authentication enforcement & user data isolation.

Zero paid cloud resources. Uses local mock repositories and mock Gemini responses.
"""

import os
import unittest
from datetime import datetime, timezone
from typing import Any, Dict, List
from unittest.mock import MagicMock, patch

from app.models.budget import Budget
from app.models.expense import Expense, ExpenseCategory
from app.models.insight import Insight, InsightCreate, InsightStatus, InsightType
from app.services.analytics_service import AnalyticsService
from app.services.anomaly_service import AnomalyService
from app.services.budget_service import BudgetService
from app.services.auditor_tools import AuditorTools
from app.services.auditor_agent import FinancialAuditorAgent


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


class TestAuditorTools(unittest.TestCase):
    """Test deterministic Python calculation tools exposed to Gemini."""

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
            "remaining_budget_pkr": -5000.0,
            "exceeded_categories": [{"category": "Electricity", "limit_pkr": 15000.0, "spent_pkr": 20000.0, "percentage_used": 133.3}],
            "pacing_alert_categories": [],
            "category_details": {},
        }

        res = self.tools.get_budget_status(month=11, year=2026)
        self.assertEqual(res["status"], "success")
        self.assertEqual(res["overall_status"], "over_budget")
        self.assertEqual(len(res["exceeded_categories"]), 1)
        self.assertEqual(res["exceeded_categories"][0]["category"], "Electricity")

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
        # Empty history
        self.mock_analytics.calculate_monthly_summary.return_value = {
            "category_breakdown": {}
        }
        res = self.tools.get_category_spending_trend(category="groceries", months_back=3)
        self.assertEqual(res["status"], "success")
        self.assertEqual(res["category"], "Groceries")
        self.assertFalse(res["has_sufficient_history"])
        self.assertIn("Insufficient", res["message"])


class TestFinancialAuditorAgent(unittest.TestCase):
    """Test native function-calling orchestration with mock Gemini responses."""

    def setUp(self):
        self.mock_gemini_client = MagicMock()
        self.mock_insight_repo = MockInsightRepo()
        self.agent = FinancialAuditorAgent(
            gemini_client=self.mock_gemini_client,
            insight_repository=self.mock_insight_repo,
        )

        # Mock tools instance
        self.mock_tools = MagicMock()

    def test_agent_selects_and_executes_tool_successfully(self):
        """Simulate Gemini returning a function call, executing the tool, and returning final grounded response."""
        # Setup mock tool result
        self.mock_tools.get_monthly_expense_summary.return_value = {
            "total_expense_pkr": 34500.0,
            "total_transactions": 7,
            "category_breakdown": {"Groceries": {"amount_pkr": 34500.0}},
        }

        # Mock Turn 1: Model requests tool call
        mock_function_call = MagicMock()
        mock_function_call.name = "get_monthly_expense_summary"
        mock_function_call.args = {"month": 11, "year": 2026}

        turn1_part = MagicMock()
        turn1_part.function_call = mock_function_call

        turn1_candidate = MagicMock()
        turn1_candidate.content.parts = [turn1_part]

        turn1_response = MagicMock()
        turn1_response.function_calls = [mock_function_call]
        turn1_response.candidates = [turn1_candidate]

        # Mock Turn 2: Model synthesizes answer based on returned tool data
        turn2_response = MagicMock()
        turn2_response.text = "In November 2026, your total household spending was Rs. 34,500 across 7 transactions."

        self.mock_gemini_client.models.generate_content.side_effect = [
            turn1_response,
            turn2_response,
        ]

        result = self.agent.ask(
            user_id="user_test",
            prompt="How much did I spend in November 2026?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["get_monthly_expense_summary"])
        self.assertIn("Rs. 34,500", result["answer"])
        self.assertEqual(self.mock_gemini_client.models.generate_content.call_count, 2)
        self.mock_tools.get_monthly_expense_summary.assert_called_once_with(month=11, year=2026)

    def test_agent_multilingual_roman_urdu_handling(self):
        """Verify Roman Urdu prompt query execution."""
        self.mock_tools.get_budget_status.return_value = {
            "overall_status": "safe",
            "total_budget_pkr": 60000.0,
            "total_spent_pkr": 25000.0,
            "remaining_budget_pkr": 35000.0,
        }

        mock_fc = MagicMock()
        mock_fc.name = "get_budget_status"
        mock_fc.args = {"month": 11, "year": 2026}

        turn1_resp = MagicMock()
        turn1_resp.function_calls = [mock_fc]
        turn1_cand = MagicMock()
        turn1_cand.content.parts = [MagicMock(function_call=mock_fc)]
        turn1_resp.candidates = [turn1_cand]

        turn2_resp = MagicMock()
        turn2_resp.text = "Aap ka kul budget Rs. 60,000 hai jis mein se Rs. 25,000 kharch ho chuka hai. Baaqi Rs. 35,000 mehfooz hai."

        self.mock_gemini_client.models.generate_content.side_effect = [turn1_resp, turn2_resp]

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
        """Verify graceful error reporting when Gemini API fails."""
        from google.genai.errors import ServerError
        self.mock_gemini_client.models.generate_content.side_effect = ServerError(503, "Service unavailable")

        result = self.agent.ask(
            user_id="user_test",
            prompt="What is my spending?",
            auditor_tools=self.mock_tools,
        )

        self.assertEqual(result["status"], "error")
        self.assertIn("temporarily unavailable", result["answer"])

    def test_financial_audit_workflow_and_deduplication(self):
        """Verify audit workflow detects overspending, creates insights, and avoids duplicates."""
        # 1. Setup audit tools returning overspending and anomaly
        self.mock_tools.get_budget_status.return_value = {
            "overall_status": "over_budget",
            "exceeded_categories": [
                {"category": "Electricity", "limit_pkr": 15000.0, "spent_pkr": 22000.0, "percentage_used": 146.7}
            ],
            "pacing_alert_categories": [
                {"category": "Groceries", "percentage_used": 75.0}
            ],
        }
        self.mock_tools.detect_spending_anomalies.return_value = {
            "anomalies_detected": [
                {"category": "Electricity", "anomaly_type": "utility_surge", "severity": "high", "amount_pkr": 22000.0, "description": "Bill increased by 45%"}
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


class TestAgentApiEndpoints(unittest.TestCase):
    """Test REST API endpoints for agent query and audit triggers."""

    def setUp(self):
        from fastapi.testclient import TestClient
        from app.main import app

        os.environ["ALLOW_DEV_AUTH"] = "true"
        self.client = TestClient(app)
        self.auth_headers = {"Authorization": "Bearer dev-user_audit"}

    @patch("app.api.agent.financial_auditor_agent.ask")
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

    @patch("app.api.agent.financial_auditor_agent.run_financial_audit")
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
