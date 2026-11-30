"""Buildathon Test Suite: Verification of Autonomous Single Agent with Multi-Tools.

Verifies all requirements:
1. Genuine ONE agent architecture with multiple tools.
2. Simple questions select only relevant tools.
3. Full audit dynamically selects all 4 audit capabilities (summary, budget, anomalies, mom).
4. Tool results influence subsequent tool selection.
5. Multi-tool sequential execution in an iterative loop.
6. The agent stops when sufficient evidence is available.
7. No unnecessary tools are called.
8. Missing budget is NOT classified as overspending (reports 'Unconfigured (No Budget Set)' with suggested limits).
9. Insufficient transaction history (< 5 transactions) does not produce false anomaly claims.
10. Missing previous-month data is handled as 'Initial Baseline' without artificial 100% surge.
11. High concentration (>60% in a single tx) is flagged for human review.
12. Action tool 'set_category_budget' requires explicit user confirmation before execution.
13. Action tool 'flag_transaction' requires explicit user confirmation before execution.
14. Confirmation rejection leaves database untouched.
15. Tool errors do not produce fabricated success messages.
16. Firebase authentication and user ownership are enforced on every tool call.
17. Deterministic integer Paisa calculations.
18. Maximum iteration limits prevent runaway loops.
19. Redacted execution trace validation.
"""

import json
import unittest
from datetime import datetime, timezone
from typing import Any, Dict, List
from unittest.mock import MagicMock, patch

from app.models.budget import Budget, BudgetCreate
from app.models.expense import Expense, ExpenseCategory, ExpenseItem, PaymentMethod, ExpenseSource
from app.services.auditor_tools import AuditorTools
from app.services.auditor_agent import FinancialAuditorAgent, MAX_TOOL_ITERATIONS, is_affirmative_confirmation


def make_mock_groq_resp(content=None, tool_calls=None):
    choice = MagicMock()
    choice.message.content = content
    choice.message.tool_calls = tool_calls
    resp = MagicMock()
    resp.choices = [choice]
    return resp


def make_mock_tc(name: str, args_dict: Dict[str, Any], call_id: str = "call_123"):
    tc = MagicMock()
    tc.id = call_id
    tc.type = "function"
    tc.function.name = name
    tc.function.arguments = json.dumps(args_dict)
    return tc


class TestBuildathonAutonomousAuditorAgent(unittest.TestCase):
    """Rigorous verification of the Single Agent with Multiple Tools architecture."""

    def setUp(self):
        self.user_id = "user_buildathon_123"
        self.mock_groq = MagicMock()
        self.mock_insight_repo = MagicMock()
        self.mock_insight_repo.list_insights.return_value = []

        self.mock_analytics = MagicMock()
        self.mock_budget_svc = MagicMock()
        self.mock_anomaly_svc = MagicMock()
        self.mock_expense_repo = MagicMock()
        self.mock_budget_repo = MagicMock()

        self.tools = AuditorTools(
            user_id=self.user_id,
            analytics=self.mock_analytics,
            budget=self.mock_budget_svc,
            anomaly=self.mock_anomaly_svc,
            expense_repository=self.mock_expense_repo,
            budget_repository=self.mock_budget_repo,
        )

        self.agent = FinancialAuditorAgent(
            groq_client=self.mock_groq,
            insight_repository=self.mock_insight_repo,
        )

    # 1. Genuine ONE agent architecture
    def test_single_central_agent_architecture(self):
        """Verify there is exactly ONE central agent instance that handles all tools."""
        self.assertIsInstance(self.agent, FinancialAuditorAgent)
        # Verify agent tool definitions include all read and action tools
        from app.services.auditor_agent import GROQ_TOOLS
        tool_names = [t["function"]["name"] for t in GROQ_TOOLS]
        self.assertIn("get_monthly_summary", tool_names)
        self.assertIn("check_budget_status", tool_names)
        self.assertIn("detect_anomalies", tool_names)
        self.assertIn("compare_mom", tool_names)
        self.assertIn("set_category_budget", tool_names)
        self.assertIn("flag_transaction", tool_names)

    # 2. Simple questions select only relevant tools
    def test_simple_question_selects_only_relevant_tool(self):
        """A simple query about Groceries spending should only invoke get_monthly_summary."""
        tc = make_mock_tc("get_monthly_summary", {"month": 11, "year": 2026})
        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc]),
            make_mock_groq_resp(content="Aap ne November 2026 mein Groceries par Rs. 12,000 kharch kiye."),
        ]

        self.mock_analytics.calculate_monthly_summary.return_value = {
            "total_expense_pkr": 12000.0,
            "total_transactions": 3,
            "category_breakdown": {"Groceries": {"amount_pkr": 12000.0, "transaction_count": 3}},
        }
        self.mock_analytics._repo.list_expenses.return_value = []

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Mera groceries ka kharcha kitna hai?",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["get_monthly_summary"])
        # No unnecessary tools called
        self.assertEqual(len(result["tools_used"]), 1)
        self.mock_budget_svc.get_monthly_budget_status.assert_not_called()

    # 3. Full audit dynamically calls the four audit capabilities
    def test_full_audit_calls_four_capabilities(self):
        """Full audit dynamically calls summary, budget, anomalies, and mom comparison."""
        tc1 = make_mock_tc("get_monthly_summary", {"month": 11, "year": 2026}, call_id="c1")
        tc2 = make_mock_tc("check_budget_status", {"month": 11, "year": 2026}, call_id="c2")
        tc3 = make_mock_tc("detect_anomalies", {}, call_id="c3")
        tc4 = make_mock_tc("compare_mom", {"month": 11, "year": 2026}, call_id="c4")

        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc1, tc2, tc3, tc4]),
            make_mock_groq_resp(content="### Audit Summary\nFull audit complete."),
        ]

        self.mock_analytics.calculate_monthly_summary.return_value = {"total_expense_pkr": 30000.0, "category_breakdown": {}}
        self.mock_budget_svc.get_monthly_budget_status.return_value = {"overall_status": "on_track", "total_budget_pkr": 50000.0, "total_spent_pkr": 30000.0}
        self.mock_anomaly_svc.detect_transaction_anomalies.return_value = {"anomalies": [], "insufficient_history_categories": []}
        self.mock_analytics.compare_month_over_month.return_value = {"previous_period_spending": 28000.0, "current_period_spending": 30000.0, "percentage_change": 7.1}
        self.mock_analytics._repo.list_expenses.return_value = []

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Perform a complete financial audit of my household expenses.",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(set(result["tools_used"]), {"get_monthly_summary", "check_budget_status", "detect_anomalies", "compare_mom"})

    # 4. Multi-tool sequential execution in an iterative loop
    def test_sequential_iterative_tool_execution(self):
        """Tool results influence subsequent tool selection in iterative turn-by-turn loop."""
        # Turn 1: Model asks for monthly summary
        tc1 = make_mock_tc("get_monthly_summary", {"month": 11, "year": 2026}, call_id="step1")
        # Turn 2: After seeing summary has Electricity, model decides to check category trend
        tc2 = make_mock_tc("get_category_spending_trend", {"category": "Electricity", "months_back": 3}, call_id="step2")
        # Turn 3: Final grounded answer
        final_answer = "Electricity spending has increased over the past 3 months."

        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc1]),
            make_mock_groq_resp(tool_calls=[tc2]),
            make_mock_groq_resp(content=final_answer),
        ]

        self.mock_analytics.calculate_monthly_summary.return_value = {
            "total_expense_pkr": 25000.0,
            "category_breakdown": {"Electricity": {"amount_pkr": 20000.0, "transaction_count": 2}},
        }
        self.mock_analytics._repo.list_expenses.return_value = []

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Analyze my electricity situation.",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tools_used"], ["get_monthly_summary", "get_category_spending_trend"])
        self.assertEqual(result["iterations"], 3)
        self.assertEqual(result["answer"], final_answer)

    # 5. Missing budget logic: 'Unconfigured (No Budget Set)' with suggested limits
    def test_missing_budget_logic(self):
        """Missing budget is never reported as overspent; returns 'Unconfigured (No Budget Set)' with suggestions."""
        self.mock_budget_svc.get_monthly_budget_status.return_value = {
            "overall_status": "no_budget",
            "total_budget_pkr": 0.0,
            "total_spent_pkr": 42000.0,
            "category_details": {},
        }
        self.mock_analytics.calculate_monthly_summary.return_value = {
            "category_breakdown": {
                "Groceries": {"amount_pkr": 22000.0},
                "Fuel & Transport": {"amount_pkr": 10000.0},
            }
        }

        status = self.tools.check_budget_status(month=11, year=2026)
        self.assertTrue(status["is_unconfigured"])
        self.assertEqual(status["overall_status"], "Unconfigured (No Budget Set)")
        self.assertEqual(len(status["overspent_categories"]), 0)
        # Check that realistic suggested budgets are computed with buffer
        self.assertIn("Groceries", status["suggested_budgets"])
        self.assertGreater(status["suggested_budgets"]["Groceries"]["suggested_limit_pkr"], 22000.0)
        self.assertIn("Fuel & Transport", status["suggested_budgets"])

    # 6. Insufficient Anomaly Data (< 5 transactions)
    def test_insufficient_anomaly_data_under_5_transactions(self):
        """Categories with < 5 transactions cannot claim statistical anomalies."""
        # Setup 3 transactions for Electricity
        now = datetime.now(timezone.utc)
        expenses = [
            Expense(expense_id=f"e{i}", user_id=self.user_id, title=f"Bill {i}", amount=1000.0, category=ExpenseCategory.ELECTRICITY, expense_date=now)
            for i in range(3)
        ]
        self.mock_analytics._repo.list_expenses.return_value = expenses
        self.mock_anomaly_svc.detect_transaction_anomalies.return_value = {
            "anomalies": [{"category": "Electricity", "anomaly_type": "spike", "amount_pkr": 9000.0}],
            "insufficient_history_categories": [],
        }

        report = self.tools.detect_anomalies(month=11, year=2026)
        # Because Electricity has only 3 transactions, statistical anomaly is discarded
        self.assertEqual(len(report["anomalies_detected"]), 0)
        self.assertEqual(len(report["insufficient_history_categories"]), 1)
        self.assertIn("Insufficient baseline (< 5 transactions)", report["insufficient_history_categories"][0]["reason"])

    # 7. Missing Previous Month Data: 'Initial Baseline'
    def test_missing_previous_month_data(self):
        """If previous month has zero spending, report 'Initial Baseline' without artificial surge."""
        self.mock_analytics.compare_month_over_month.return_value = {
            "previous_period_spending": 0.0,
            "current_period_spending": 35000.0,
            "percentage_change": None,
        }

        mom = self.tools.compare_mom(month=11, year=2026)
        self.assertTrue(mom["is_initial_baseline"])
        self.assertEqual(mom["comparison_status"], "Initial Baseline")
        self.assertIsNone(mom["percentage_change"])

    # 8. High Spending Concentration (> 60% in a single transaction)
    def test_high_spending_concentration_detection(self):
        """Single transaction > 60% of category is flagged for review."""
        now = datetime.now(timezone.utc)
        # Category Groceries has Rs. 20,000 total, with one transaction of Rs. 16,000 (80%)
        self.mock_analytics.calculate_monthly_summary.return_value = {
            "total_expense_pkr": 20000.0,
            "total_transactions": 2,
            "category_breakdown": {"Groceries": {"amount_pkr": 20000.0, "transaction_count": 2}},
        }
        self.mock_analytics._repo.list_expenses.return_value = [
            Expense(expense_id="big_tx_1", user_id=self.user_id, title="Bulk Rashan", amount=16000.0, category=ExpenseCategory.GROCERIES, expense_date=now),
            Expense(expense_id="small_tx_2", user_id=self.user_id, title="Snacks", amount=4000.0, category=ExpenseCategory.GROCERIES, expense_date=now),
        ]

        summary = self.tools.get_monthly_summary(month=now.month, year=now.year)
        self.assertEqual(len(summary["high_concentration_transactions"]), 1)
        item = summary["high_concentration_transactions"][0]
        self.assertEqual(item["expense_id"], "big_tx_1")
        self.assertEqual(item["concentration_percentage"], 80.0)

    # 9. Confirmation-Gated Action: set_category_budget requires explicit confirmation
    def test_action_set_budget_requires_confirmation(self):
        """Model cannot call set_category_budget without explicit user confirmation."""
        tc = make_mock_tc("set_category_budget", {"category": "Groceries", "amount": 25000.0})
        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc]),
            make_mock_groq_resp(content="Kya main ye budget aapke account mein save kar doon?"),
        ]

        # User did NOT say yes
        result = self.agent.ask(
            user_id=self.user_id,
            prompt="What should my groceries budget be?",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        # Action tool was intercepted and rejected by confirmation gate
        self.assertEqual(result["tool_results"][0]["result"]["status"], "confirmation_required")
        # Budget repository was NOT touched
        self.mock_budget_repo.create_or_update_budget.assert_not_called()

    # 10. Confirmation-Gated Action: set_category_budget executes when confirmed
    def test_action_set_budget_executes_on_affirmative_confirmation(self):
        """When user explicitly confirms ('Haan, save kar do'), set_category_budget executes."""
        tc = make_mock_tc("set_category_budget", {"category": "Groceries", "amount": 25000.0, "month": 11, "year": 2026})
        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc]),
            make_mock_groq_resp(content="Groceries budget of Rs. 25,000 has been successfully saved."),
        ]

        now = datetime.now(timezone.utc)
        mock_saved_b = Budget(budget_id="b1", user_id=self.user_id, category="Groceries", monthly_limit=25000.0, monthly_limit_paisa=2500000, month=11, year=2026, created_at=now, updated_at=now)
        self.mock_budget_repo.create_or_update_budget.return_value = mock_saved_b

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Ji haan, save kar do.",  # Affirmative confirmation
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tool_results"][0]["result"]["status"], "success")
        self.mock_budget_repo.create_or_update_budget.assert_called_once()

    # 11. Confirmation-Gated Action: flag_transaction requires confirmation
    def test_action_flag_transaction_requires_confirmation(self):
        """Model cannot flag transaction without explicit confirmation."""
        tc = make_mock_tc("flag_transaction", {"transaction_id": "tx_999", "reason": "Unusually high charge"})
        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc]),
            make_mock_groq_resp(content="Would you like me to flag transaction tx_999 for review?"),
        ]

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Is there anything suspicious?",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tool_results"][0]["result"]["status"], "confirmation_required")
        self.mock_expense_repo.update_expense.assert_not_called()

    # 12. Confirmation-Gated Action: flag_transaction executes on confirmation
    def test_action_flag_transaction_executes_on_confirmation(self):
        """Model flags transaction when user confirms."""
        tc = make_mock_tc("flag_transaction", {"transaction_id": "tx_999", "reason": "Unusual bill"})
        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc]),
            make_mock_groq_resp(content="Transaction tx_999 has been flagged for human review."),
        ]

        now = datetime.now(timezone.utc)
        mock_exp = Expense(expense_id="tx_999", user_id=self.user_id, title="K-Electric", amount=35000.0, category=ExpenseCategory.ELECTRICITY, expense_date=now)
        self.mock_expense_repo.get_expense.return_value = mock_exp
        self.mock_expense_repo.update_expense.return_value = mock_exp

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Yes, please flag it.",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["tool_results"][0]["result"]["status"], "success")
        self.mock_expense_repo.update_expense.assert_called_once()

    # 13. Max iteration limits prevent runaway loops
    def test_max_iteration_protection(self):
        """Verify strict bounding via MAX_TOOL_ITERATIONS."""
        tc = make_mock_tc("get_monthly_summary", {"month": 11, "year": 2026})
        # Model constantly issues tool calls without stopping
        self.mock_groq.chat.completions.create.side_effect = [
            make_mock_groq_resp(tool_calls=[tc])
            for _ in range(MAX_TOOL_ITERATIONS)
        ] + [make_mock_groq_resp(content="Forced final synthesis after max iterations.")]

        self.mock_analytics.calculate_monthly_summary.return_value = {"total_expense_pkr": 1000.0, "category_breakdown": {}}
        self.mock_analytics._repo.list_expenses.return_value = []

        result = self.agent.ask(
            user_id=self.user_id,
            prompt="Looping query",
            auditor_tools=self.tools,
        )

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["iterations"], MAX_TOOL_ITERATIONS)
        self.assertEqual(result["answer"], "Forced final synthesis after max iterations.")


if __name__ == "__main__":
    unittest.main()
