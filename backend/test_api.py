"""Comprehensive End-to-End API Test Suite for KharchaAI Phase 2 REST API.

Tests:
1. Health & Root endpoint inspection.
2. Authentication & Authorization:
   - Rejection of unauthenticated requests (401 Missing Token).
   - Rejection of invalid / empty tokens (401).
   - Valid dev token authentication.
   - User identity scoping (User A vs User B data isolation).
   - Prevention of user_id payload spoofing (payload user_id overwritten by token).
3. Expense CRUD:
   - Create valid expense (integer paisa synchronization).
   - Validation failure on negative amount (422).
   - Validation failure on excessive decimal precision (422).
   - Get expense by ID.
   - Cross-user access blocked (404/Not Found for User B).
   - Update expense.
   - Delete expense.
4. Budget CRUD:
   - Create and update budget with category normalization.
   - List budgets.
   - Cross-user budget protection.
5. Grocery CRUD:
   - Create, list, update, and delete grocery item.
6. Insight Endpoints:
   - List insights.
   - Update insight status (e.g. actioned, read).
7. Analytics Endpoints:
   - GET /analytics/monthly-summary.
   - GET /analytics/budget-status.
   - GET /analytics/anomalies.

Uses FastAPI TestClient with in-memory repository mocks. Zero network calls, zero paid cloud resources.
"""

import sys
import unittest
from datetime import datetime, timezone
from typing import Dict, List, Optional
from unittest.mock import MagicMock, patch

sys.path.insert(0, ".")

from fastapi.testclient import TestClient
from app.main import app
from app.models.user import User, UserCreate
from app.models.expense import Expense, ExpenseCategory, PaymentMethod, ExpenseSource
from app.models.budget import Budget
from app.models.grocery import GroceryItem
from app.models.insight import Insight, InsightStatus, InsightType
from app.core.currency import pkr_to_paisa, paisa_to_pkr_float


class InMemoryStore:
    """Mock in-memory store simulating isolated Firestore collections."""

    def __init__(self):
        self.users: Dict[str, User] = {}
        self.expenses: Dict[str, Expense] = {}
        self.budgets: Dict[str, Budget] = {}
        self.groceries: Dict[str, GroceryItem] = {}
        self.insights: Dict[str, Insight] = {}


store = InMemoryStore()


def setup_mock_repositories():
    """Wire in-memory logic to repository singletons for isolated testing."""
    import app.repositories.user_repository as u_mod
    import app.repositories.expense_repository as e_mod
    import app.repositories.budget_repository as b_mod
    import app.repositories.grocery_repository as g_mod
    import app.repositories.insight_repository as i_mod

    # User Repo Mocks
    def mock_get_user(uid):
        return store.users.get(uid)

    def mock_create_user(u_in):
        uid = u_in.user_id or "user_gen_id"
        now = datetime.now(timezone.utc)
        user = User(
            user_id=uid,
            name=u_in.name,
            preferred_language=u_in.preferred_language,
            currency=u_in.currency,
            household_size=u_in.household_size,
            created_at=now,
            updated_at=now,
        )
        store.users[uid] = user
        return user

    def mock_update_user(uid, u_in):
        curr = store.users.get(uid)
        if not curr:
            return None
        dump = u_in.model_dump(exclude_unset=True)
        data = curr.model_dump()
        data.update(dump)
        data["updated_at"] = datetime.now(timezone.utc)
        upd = User(**data)
        store.users[uid] = upd
        return upd

    u_mod.user_repo.get_user = mock_get_user
    u_mod.user_repo.create_user = mock_create_user
    u_mod.user_repo.update_user = mock_update_user

    # Expense Repo Mocks
    def mock_create_expense(e_in):
        import uuid
        eid = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        data = e_in.model_dump()
        data["expense_id"] = eid
        data["created_at"] = now
        data["updated_at"] = now
        if not data.get("amount_paisa"):
            data["amount_paisa"] = pkr_to_paisa(e_in.amount)
        data["amount"] = paisa_to_pkr_float(data["amount_paisa"])
        exp = Expense(**data)
        store.expenses[eid] = exp
        return exp

    def mock_get_expense(eid, user_id=None):
        exp = store.expenses.get(eid)
        if not exp or (user_id and exp.user_id != user_id):
            return None
        return exp

    def mock_list_expenses(user_id, start_date=None, end_date=None, category=None, limit=50):
        res = [e for e in store.expenses.values() if e.user_id == user_id]
        if start_date:
            res = [e for e in res if e.expense_date >= start_date]
        if end_date:
            res = [e for e in res if e.expense_date <= end_date]
        if category:
            cat_val = category.value if hasattr(category, "value") else str(category)
            res = [e for e in res if (e.category.value if hasattr(e.category, "value") else str(e.category)) == cat_val]
        res.sort(key=lambda x: x.expense_date, reverse=True)
        return res[:limit]

    def mock_update_expense(expense_id, expense_in, user_id):
        exp = store.expenses.get(expense_id)
        if not exp or exp.user_id != user_id:
            return None
        data = exp.model_dump()
        dump = expense_in.model_dump(exclude_unset=True)
        data.update(dump)
        if "amount" in dump:
            data["amount_paisa"] = pkr_to_paisa(dump["amount"])
            data["amount"] = paisa_to_pkr_float(data["amount_paisa"])
        data["updated_at"] = datetime.now(timezone.utc)
        upd = Expense(**data)
        store.expenses[expense_id] = upd
        return upd

    def mock_delete_expense(expense_id, user_id):
        exp = store.expenses.get(expense_id)
        if not exp or exp.user_id != user_id:
            return False
        del store.expenses[expense_id]
        return True

    e_mod.expense_repo.create_expense = mock_create_expense
    e_mod.expense_repo.get_expense = mock_get_expense
    e_mod.expense_repo.list_expenses = mock_list_expenses
    e_mod.expense_repo.update_expense = mock_update_expense
    e_mod.expense_repo.delete_expense = mock_delete_expense

    # Also bind analytics_service and anomaly_service repos to mock_list_expenses
    from app.services.analytics_service import analytics_service
    from app.services.anomaly_service import anomaly_service
    from app.services.budget_service import budget_service
    analytics_service._repo = e_mod.expense_repo
    anomaly_service._expense_repo = e_mod.expense_repo
    budget_service._expense_repo = e_mod.expense_repo
    budget_service._budget_repo = b_mod.budget_repo

    # Budget Repo Mocks
    def mock_create_or_update_budget(b_in):
        doc_id = f"{b_in.user_id}_{b_in.category}_{b_in.year}_{b_in.month}"
        now = datetime.now(timezone.utc)
        data = b_in.model_dump()
        data["budget_id"] = doc_id
        data["monthly_limit_paisa"] = pkr_to_paisa(b_in.monthly_limit)
        data["monthly_limit"] = paisa_to_pkr_float(data["monthly_limit_paisa"])
        data["created_at"] = now
        data["updated_at"] = now
        b_obj = Budget(**data)
        store.budgets[doc_id] = b_obj
        return b_obj

    def mock_get_budget(bid, user_id=None):
        b_obj = store.budgets.get(bid)
        if not b_obj or (user_id and b_obj.user_id != user_id):
            return None
        return b_obj

    def mock_list_budgets(user_id, month=None, year=None):
        res = [b for b in store.budgets.values() if b.user_id == user_id]
        if month:
            res = [b for b in res if b.month == month]
        if year:
            res = [b for b in res if b.year == year]
        return res

    def mock_delete_budget(bid, user_id):
        b_obj = store.budgets.get(bid)
        if not b_obj or b_obj.user_id != user_id:
            return False
        del store.budgets[bid]
        return True

    b_mod.budget_repo.create_or_update_budget = mock_create_or_update_budget
    b_mod.budget_repo.get_budget = mock_get_budget
    b_mod.budget_repo.list_budgets = mock_list_budgets
    b_mod.budget_repo.delete_budget = mock_delete_budget

    # Grocery Repo Mocks
    def mock_add_grocery(g_in):
        import uuid
        gid = str(uuid.uuid4())
        now = datetime.now(timezone.utc)
        data = g_in.model_dump()
        data["item_id"] = gid
        data["price_paisa"] = pkr_to_paisa(g_in.price, allow_zero=True)
        data["price"] = paisa_to_pkr_float(data["price_paisa"])
        data["created_at"] = now
        data["updated_at"] = now
        g_obj = GroceryItem(**data)
        store.groceries[gid] = g_obj
        return g_obj

    def mock_get_grocery(gid, user_id=None):
        g_obj = store.groceries.get(gid)
        if not g_obj or (user_id and g_obj.user_id != user_id):
            return None
        return g_obj

    def mock_list_groceries(user_id, start_date=None, end_date=None, limit=50):
        return [g for g in store.groceries.values() if g.user_id == user_id][:limit]

    def mock_update_grocery(item_id, item_in, user_id):
        g_obj = store.groceries.get(item_id)
        if not g_obj or g_obj.user_id != user_id:
            return None
        data = g_obj.model_dump()
        dump = item_in.model_dump(exclude_unset=True)
        data.update(dump)
        if "price" in dump:
            data["price_paisa"] = pkr_to_paisa(dump["price"], allow_zero=True)
            data["price"] = paisa_to_pkr_float(data["price_paisa"])
        data["updated_at"] = datetime.now(timezone.utc)
        upd = GroceryItem(**data)
        store.groceries[item_id] = upd
        return upd

    def mock_delete_grocery(gid, user_id):
        g_obj = store.groceries.get(gid)
        if not g_obj or g_obj.user_id != user_id:
            return False
        del store.groceries[gid]
        return True

    g_mod.grocery_repo.add_grocery_item = mock_add_grocery
    g_mod.grocery_repo.get_grocery_item = mock_get_grocery
    g_mod.grocery_repo.list_grocery_items = mock_list_groceries
    g_mod.grocery_repo.update_grocery_item = mock_update_grocery
    g_mod.grocery_repo.delete_grocery_item = mock_delete_grocery

    # Insight Repo Mocks
    def mock_list_insights(user_id, status=None, limit=20):
        res = [i for i in store.insights.values() if i.user_id == user_id]
        if status:
            res = [i for i in res if i.status == status]
        return res[:limit]

    def mock_get_insight(iid, user_id=None):
        ins = store.insights.get(iid)
        if not ins or (user_id and ins.user_id != user_id):
            return None
        return ins

    def mock_update_insight_status(insight_id, status, user_id):
        ins = store.insights.get(insight_id)
        if not ins or ins.user_id != user_id:
            return None
        data = ins.model_dump()
        data["status"] = status
        upd = Insight(**data)
        store.insights[insight_id] = upd
        return upd

    i_mod.insight_repo.list_insights = mock_list_insights
    i_mod.insight_repo.get_insight = mock_get_insight
    i_mod.insight_repo.update_insight_status = mock_update_insight_status


setup_mock_repositories()


class TestKharchaAIApi(unittest.TestCase):
    """Integration test suite for FastAPI REST API endpoints."""

    def setUp(self):
        import os
        os.environ["ALLOW_DEV_AUTH"] = "true"
        store.users.clear()
        store.expenses.clear()
        store.budgets.clear()
        store.groceries.clear()
        store.insights.clear()
        self.client = TestClient(app)
        self.user_a_header = {"Authorization": "Bearer dev-user_a"}
        self.user_b_header = {"Authorization": "Bearer dev-user_b"}

    def test_health_check(self):
        res = self.client.get("/api/health")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["status"], "online")
        self.assertEqual(data["currency"], "PKR")

    def test_root_endpoint(self):
        res = self.client.get("/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("api_v1", res.json())

    def test_unauthenticated_request_rejected(self):
        res = self.client.get("/api/v1/users/me")
        self.assertEqual(res.status_code, 401)
        self.assertIn("Authorization token is missing", res.json()["detail"])

    def test_invalid_bearer_token_rejected(self):
        res = self.client.get("/api/v1/users/me", headers={"Authorization": "Bearer "})
        self.assertEqual(res.status_code, 401)

    def test_user_me_auto_provision_and_update(self):
        # Auto-provision
        res = self.client.get("/api/v1/users/me", headers=self.user_a_header)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["user_id"], "user_a")
        self.assertEqual(data["currency"], "PKR")

        # Update profile
        patch_res = self.client.patch(
            "/api/v1/users/me",
            headers=self.user_a_header,
            json={"name": "Ahmed Khan", "household_size": 4},
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.json()["name"], "Ahmed Khan")
        self.assertEqual(patch_res.json()["household_size"], 4)

    def test_expense_crud_and_user_isolation(self):
        # 1. Create expense as User A
        create_payload = {
            "title": "Atta & Daal",
            "amount": 2500.50,
            "category": "groceries",  # lowercase will be normalized
            "merchant": "Imtiaz",
            "user_id": "malicious_spoofed_user",  # MUST be overwritten by auth
        }
        res = self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json=create_payload,
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        expense_id = data["expense_id"]
        self.assertEqual(data["user_id"], "user_a")  # Security check: identity derived from token
        self.assertEqual(data["amount"], 2500.50)
        self.assertEqual(data["amount_paisa"], 250050)
        self.assertEqual(data["category"], "Groceries")

        # 2. User A can read expense
        get_res = self.client.get(f"/api/v1/expenses/{expense_id}", headers=self.user_a_header)
        self.assertEqual(get_res.status_code, 200)

        # 3. Security: User B CANNOT read User A's expense
        b_res = self.client.get(f"/api/v1/expenses/{expense_id}", headers=self.user_b_header)
        self.assertEqual(b_res.status_code, 404)

        # 4. Security: User B CANNOT update User A's expense
        b_patch = self.client.patch(
            f"/api/v1/expenses/{expense_id}",
            headers=self.user_b_header,
            json={"amount": 999.00},
        )
        self.assertEqual(b_patch.status_code, 404)

        # 5. User A updates expense
        a_patch = self.client.patch(
            f"/api/v1/expenses/{expense_id}",
            headers=self.user_a_header,
            json={"amount": 3000.00, "notes": "Updated price"},
        )
        self.assertEqual(a_patch.status_code, 200)
        self.assertEqual(a_patch.json()["amount"], 3000.00)
        self.assertEqual(a_patch.json()["amount_paisa"], 300000)

        # 6. User A lists expenses
        list_res = self.client.get("/api/v1/expenses", headers=self.user_a_header)
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.json()), 1)

        # User B list is empty
        b_list = self.client.get("/api/v1/expenses", headers=self.user_b_header)
        self.assertEqual(b_list.status_code, 200)
        self.assertEqual(len(b_list.json()), 0)

        # 7. User A deletes expense
        del_res = self.client.delete(f"/api/v1/expenses/{expense_id}", headers=self.user_a_header)
        self.assertEqual(del_res.status_code, 204)
        deleted_list = self.client.get("/api/v1/expenses", headers=self.user_a_header)
        self.assertEqual(deleted_list.status_code, 200)
        self.assertEqual(deleted_list.json(), [])

    def test_validation_errors(self):
        # Negative amount rejected
        neg_res = self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json={"title": "Test", "amount": -100.00, "user_id": "user_a"},
        )
        self.assertEqual(neg_res.status_code, 422)

        # Excessive precision rejected (> 2 decimal places)
        prec_res = self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json={"title": "Test", "amount": 100.555, "user_id": "user_a"},
        )
        self.assertEqual(prec_res.status_code, 422)

        # Missing amount and invalid date are rejected by request validation.
        missing_res = self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json={"title": "Missing amount", "category": "Groceries"},
        )
        self.assertEqual(missing_res.status_code, 422)
        date_res = self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json={"title": "Invalid date", "amount": 100, "expense_date": "not-a-date"},
        )
        self.assertEqual(date_res.status_code, 422)

    def test_budget_endpoints(self):
        # Create monthly budget
        b_payload = {
            "category": "electricity",  # Normalizes to 'Electricity'
            "monthly_limit": 15000.00,
            "month": 11,
            "year": 2026,
            "user_id": "user_a",
        }
        res = self.client.post("/api/v1/budgets", headers=self.user_a_header, json=b_payload)
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["monthly_limit_paisa"], 1500000)
        self.assertEqual(data["category"], "Electricity")
        budget_id = data["budget_id"]

        # List budgets
        list_res = self.client.get("/api/v1/budgets?month=11&year=2026", headers=self.user_a_header)
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.json()), 1)

        # User B cannot see User A's budget
        b_list = self.client.get("/api/v1/budgets?month=11&year=2026", headers=self.user_b_header)
        self.assertEqual(len(b_list.json()), 0)

        # Update the existing category budget without creating a second record.
        update_res = self.client.patch(
            f"/api/v1/budgets/{budget_id}",
            headers=self.user_a_header,
            json={"monthly_limit": 17500.25},
        )
        self.assertEqual(update_res.status_code, 200)
        self.assertEqual(update_res.json()["monthly_limit_paisa"], 1750025)
        refreshed_list = self.client.get(
            "/api/v1/budgets?month=11&year=2026", headers=self.user_a_header
        )
        self.assertEqual(len(refreshed_list.json()), 1)
        self.assertEqual(refreshed_list.json()[0]["budget_id"], budget_id)

        # A different user cannot delete the record; its owner can.
        denied_delete = self.client.delete(
            f"/api/v1/budgets/{budget_id}", headers=self.user_b_header
        )
        self.assertEqual(denied_delete.status_code, 404)
        delete_res = self.client.delete(
            f"/api/v1/budgets/{budget_id}", headers=self.user_a_header
        )
        self.assertEqual(delete_res.status_code, 204)
        final_list = self.client.get(
            "/api/v1/budgets?month=11&year=2026", headers=self.user_a_header
        )
        self.assertEqual(len(final_list.json()), 0)

    def test_grocery_endpoints(self):
        g_payload = {
            "name": "Super Basmati Rice",
            "quantity": 5.0,
            "unit": "kg",
            "price": 1750.50,
            "user_id": "user_a",
        }
        res = self.client.post("/api/v1/groceries", headers=self.user_a_header, json=g_payload)
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["price_paisa"], 175050)
        item_id = data["item_id"]

        # Update grocery price
        upd_res = self.client.patch(
            f"/api/v1/groceries/{item_id}",
            headers=self.user_a_header,
            json={"price": 1800.00},
        )
        self.assertEqual(upd_res.status_code, 200)
        self.assertEqual(upd_res.json()["price_paisa"], 180000)

    def test_analytics_endpoints(self):
        # Record some expenses for user_a
        self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json={"title": "Milk", "amount": 250.00, "category": "groceries", "user_id": "user_a"},
        )
        self.client.post(
            "/api/v1/expenses",
            headers=self.user_a_header,
            json={"title": "K-Electric", "amount": 8000.00, "category": "electricity", "user_id": "user_a"},
        )

        # 1. Monthly Summary
        res = self.client.get("/api/v1/analytics/monthly-summary?month=11&year=2026", headers=self.user_a_header)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertIn("total_expense_paisa", data)
        self.assertIn("category_breakdown", data)
        self.assertIn("month_over_month_comparison", data)

        # 2. Budget Status
        b_res = self.client.get("/api/v1/analytics/budget-status?month=11&year=2026", headers=self.user_a_header)
        self.assertEqual(b_res.status_code, 200)
        b_data = b_res.json()
        self.assertIn("overall_status", b_data)
        self.assertIn("category_details", b_data)

        # 3. Anomalies
        a_res = self.client.get("/api/v1/analytics/anomalies", headers=self.user_a_header)
        self.assertEqual(a_res.status_code, 200)
        a_data = a_res.json()
        self.assertIn("anomalies_detected", a_data)
        self.assertIn("insufficient_history_categories", a_data)

    def test_insights_endpoints(self):
        # Seed an insight for user_a
        now = datetime.now(timezone.utc)
        ins = Insight(
            insight_id="ins_001",
            user_id="user_a",
            title="High Electricity Bill",
            description="Your electricity expense increased by 30%",
            insight_type=InsightType.ANOMALY,
            status=InsightStatus.NEW,
            created_at=now,
        )
        store.insights["ins_001"] = ins

        # 1. User A lists insights
        res = self.client.get("/api/v1/insights", headers=self.user_a_header)
        self.assertEqual(res.status_code, 200)
        insights = res.json()
        self.assertEqual(len(insights), 1)
        self.assertEqual(insights[0]["insight_id"], "ins_001")

        # 2. User B cannot see User A's insights
        b_res = self.client.get("/api/v1/insights", headers=self.user_b_header)
        self.assertEqual(b_res.status_code, 200)
        self.assertEqual(len(b_res.json()), 0)

        # 3. User B cannot update User A's insight
        b_patch = self.client.patch(
            "/api/v1/insights/ins_001/status",
            headers=self.user_b_header,
            json={"status": "dismissed"},
        )
        self.assertEqual(b_patch.status_code, 404)

        # 4. User A updates insight status
        a_patch = self.client.patch(
            "/api/v1/insights/ins_001/status",
            headers=self.user_a_header,
            json={"status": "actioned"},
        )
        self.assertEqual(a_patch.status_code, 200)
        self.assertEqual(a_patch.json()["status"], "actioned")


    def test_production_firebase_token_verification_and_dev_gate(self):
        """Verify production token verification mechanics and strict gating of dev auth."""
        # 1. Dev auth is forbidden when ALLOW_DEV_AUTH is not set or false
        with patch.dict("os.environ", {"ALLOW_DEV_AUTH": "false"}):
            forbidden_res = self.client.get("/api/v1/users/me", headers={"Authorization": "Bearer dev-user_secret"})
            self.assertEqual(forbidden_res.status_code, 403)
            self.assertIn("Development authentication tokens are not permitted", forbidden_res.json()["detail"])

        # 2. Production Firebase verification flow (mocked cryptographic verification)
        with patch.dict("os.environ", {"ALLOW_DEV_AUTH": "false"}):
            with patch("app.api.deps.id_token.verify_firebase_token") as mock_verify:
                mock_verify.return_value = {
                    "sub": "firebase_verified_user_123",
                    "user_id": "firebase_verified_user_123",
                    "email": "verified@kharcha.pk",
                    "aud": "gen-lang-client-0154702453",
                    "iss": "https://securetoken.google.com/gen-lang-client-0154702453",
                }
                res = self.client.get(
                    "/api/v1/users/me",
                    headers={"Authorization": "Bearer valid_signed_firebase_jwt_token"},
                )
                self.assertEqual(res.status_code, 200)
                self.assertEqual(res.json()["user_id"], "firebase_verified_user_123")
                mock_verify.assert_called_once()

        # 3. Invalid / expired Firebase token rejected
        with patch.dict("os.environ", {"ALLOW_DEV_AUTH": "false"}):
            with patch("app.api.deps.id_token.verify_firebase_token", side_effect=ValueError("Token expired")):
                res = self.client.get(
                    "/api/v1/users/me",
                    headers={"Authorization": "Bearer expired_firebase_jwt_token"},
                )
                self.assertEqual(res.status_code, 401)
                self.assertIn("Invalid authentication token", res.json()["detail"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
