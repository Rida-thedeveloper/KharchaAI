"""Live HTTP-style expense and budget checks against local Firebase emulators only.

This class skips in normal mode. Set the documented emulator variables and start
Auth + Firestore emulators before running this module. It never contacts cloud
Firebase: emulator mode forces a demo project, loopback-only hosts, and the
default emulator database.
"""

import json
import os
import unittest
import uuid
from datetime import datetime, timezone
from urllib.error import URLError
from urllib.request import Request, urlopen

from app.core.config import settings


AUTH_EMULATOR = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts"
FAKE_EMULATOR_API_KEY = "emulator-test-key"


class FirebaseEmulatorHttpIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if os.environ.get("USE_FIREBASE_EMULATORS", "").lower() != "true" or not settings.USE_FIREBASE_EMULATORS:
            raise unittest.SkipTest("Set the explicit Firebase emulator mode and start the local emulators.")

        from fastapi.testclient import TestClient
        from app.main import app

        cls.client = TestClient(app, client=("127.0.0.1", 50000))
        cls.users = []
        cls.expenses = []
        cls.budgets = []
        try:
            cls.user_a, cls.token_a = cls._create_emulator_user()
            cls.user_b, cls.token_b = cls._create_emulator_user()
        except Exception:
            cls._delete_emulator_users()
            cls.client.close()
            raise

    @classmethod
    def _create_emulator_user(cls):
        nonce = uuid.uuid4().hex
        payload = {
            "email": f"kharchaai-{nonce}@example.test",
            "password": "local-emulator-test-password",
            "returnSecureToken": True,
        }
        request = Request(
            f"{AUTH_EMULATOR}:signUp?key={FAKE_EMULATOR_API_KEY}",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urlopen(request, timeout=5) as response:
                body = json.loads(response.read().decode("utf-8"))
        except (URLError, TimeoutError, ValueError) as exc:
            raise RuntimeError("Auth Emulator user setup failed; verify the local emulator is running.") from exc

        user = {"uid": body["localId"], "token": body["idToken"]}
        cls.users.append(user)
        return user["uid"], user["token"]

    @classmethod
    def _delete_emulator_users(cls):
        for user in getattr(cls, "users", []):
            request = Request(
                f"{AUTH_EMULATOR}:delete?key={FAKE_EMULATOR_API_KEY}",
                data=json.dumps({"idToken": user["token"]}).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urlopen(request, timeout=5):
                    pass
            except (URLError, TimeoutError):
                raise AssertionError("Emulator test-user cleanup failed.")

    @classmethod
    def tearDownClass(cls):
        if not hasattr(cls, "client"):
            return
        for budget in getattr(cls, "budgets", []):
            response = cls.client.delete(
                f"/api/v1/budgets/{budget['id']}",
                headers={"Authorization": f"Bearer {budget['token']}"},
            )
            if response.status_code not in (204, 404):
                raise AssertionError("Emulator budget cleanup failed.")
        for expense in getattr(cls, "expenses", []):
            response = cls.client.delete(
                f"/api/v1/expenses/{expense['id']}",
                headers={"Authorization": f"Bearer {expense['token']}"},
            )
            if response.status_code not in (204, 404):
                raise AssertionError("Emulator expense cleanup failed.")

        cls._delete_emulator_users()
        cls.client.close()

    @staticmethod
    def auth(token):
        return {"Authorization": f"Bearer {token}"}

    def test_missing_and_invalid_tokens_are_rejected(self):
        self.assertEqual(self.client.get("/api/v1/expenses").status_code, 401)
        response = self.client.get(
            "/api/v1/expenses",
            headers=self.auth("not-a-valid-emulator-token"),
        )
        self.assertEqual(response.status_code, 401)

    def test_expense_crud_decimal_persistence_and_user_isolation(self):
        now = datetime.now(timezone.utc).isoformat()
        create = self.client.post(
            "/api/v1/expenses",
            headers=self.auth(self.token_a),
            json={
                "title": "Phase 10D emulator expense",
                "amount": 125.50,
                "user_id": "must-be-overridden-by-token",
                "category": "Groceries",
                "merchant": "Emulator Test Shop",
                "payment_method": "Cash",
                "expense_date": now,
                "source": "manual",
                "notes": "Temporary isolated test record",
            },
        )
        self.assertEqual(create.status_code, 201)
        created = create.json()
        expense_id = created["expense_id"]
        self.expenses.append({"id": expense_id, "token": self.token_a})
        self.assertEqual(created["user_id"], self.user_a)
        self.assertEqual(created["amount"], 125.5)
        self.assertEqual(created["amount_paisa"], 12550)

        fresh_list = self.client.get("/api/v1/expenses", headers=self.auth(self.token_a))
        self.assertEqual(fresh_list.status_code, 200)
        self.assertTrue(any(row["expense_id"] == expense_id for row in fresh_list.json()))
        self.assertEqual(
            self.client.get(f"/api/v1/expenses/{expense_id}", headers=self.auth(self.token_a)).status_code,
            200,
        )
        self.assertEqual(
            self.client.get(f"/api/v1/expenses/{expense_id}", headers=self.auth(self.token_b)).status_code,
            404,
        )

        update = self.client.patch(
            f"/api/v1/expenses/{expense_id}",
            headers=self.auth(self.token_a),
            json={"title": "Phase 10D edited expense", "amount": 125.50},
        )
        self.assertEqual(update.status_code, 200)
        self.assertEqual(update.json()["amount"], 125.5)
        self.assertEqual(update.json()["amount_paisa"], 12550)
        self.assertEqual(
            self.client.patch(
                f"/api/v1/expenses/{expense_id}",
                headers=self.auth(self.token_b),
                json={"amount": 1.0},
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(
                f"/api/v1/expenses/{expense_id}",
                headers=self.auth(self.token_b),
            ).status_code,
            404,
        )

        delete = self.client.delete(f"/api/v1/expenses/{expense_id}", headers=self.auth(self.token_a))
        self.assertEqual(delete.status_code, 204)
        refreshed = self.client.get("/api/v1/expenses", headers=self.auth(self.token_a))
        self.assertFalse(any(row["expense_id"] == expense_id for row in refreshed.json()))
        self.assertEqual(
            self.client.get(f"/api/v1/expenses/{expense_id}", headers=self.auth(self.token_a)).status_code,
            404,
        )

    def test_budget_crud_dashboard_recalculation_and_user_isolation(self):
        now = datetime.now(timezone.utc)
        period = {"month": now.month, "year": now.year}
        budget_response = self.client.post(
            "/api/v1/budgets",
            headers=self.auth(self.token_a),
            json={
                "user_id": "must-be-overridden-by-token",
                "category": "Groceries",
                "monthly_limit": 500.0,
                "currency": "PKR",
                **period,
            },
        )
        self.assertEqual(budget_response.status_code, 201)
        budget = budget_response.json()
        budget_id = budget["budget_id"]
        self.budgets.append({"id": budget_id, "token": self.token_a})
        self.assertEqual(budget["user_id"], self.user_a)
        self.assertEqual(
            self.client.get(f"/api/v1/budgets/{budget_id}", headers=self.auth(self.token_b)).status_code,
            404,
        )

        expense_response = self.client.post(
            "/api/v1/expenses",
            headers=self.auth(self.token_a),
            json={
                "title": "Phase 10D budget-linked expense",
                "amount": 200.25,
                "user_id": "must-be-overridden-by-token",
                "category": "Groceries",
                "expense_date": now.isoformat(),
            },
        )
        self.assertEqual(expense_response.status_code, 201)
        expense_id = expense_response.json()["expense_id"]
        self.expenses.append({"id": expense_id, "token": self.token_a})

        status_path = f"/api/v1/analytics/budget-status?month={now.month}&year={now.year}"
        status = self.client.get(status_path, headers=self.auth(self.token_a)).json()
        self.assertEqual(status["total_budget_pkr"], 500.0)
        self.assertEqual(status["total_spent_pkr"], 200.25)
        self.assertEqual(status["total_remaining_pkr"], 299.75)

        summary = self.client.get(
            f"/api/v1/analytics/monthly-summary?month={now.month}&year={now.year}&compare_previous=false",
            headers=self.auth(self.token_a),
        ).json()
        self.assertEqual(summary["total_transactions"], 1)
        self.assertEqual(summary["total_expense_pkr"], 200.25)

        changed_budget = self.client.patch(
            f"/api/v1/budgets/{budget_id}",
            headers=self.auth(self.token_a),
            json={"monthly_limit": 600.0},
        )
        self.assertEqual(changed_budget.status_code, 200)
        self.assertEqual(changed_budget.json()["monthly_limit"], 600.0)
        self.assertEqual(
            self.client.patch(
                f"/api/v1/budgets/{budget_id}",
                headers=self.auth(self.token_b),
                json={"monthly_limit": 1.0},
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.delete(
                f"/api/v1/budgets/{budget_id}",
                headers=self.auth(self.token_b),
            ).status_code,
            404,
        )

        self.assertEqual(self.client.delete(f"/api/v1/expenses/{expense_id}", headers=self.auth(self.token_a)).status_code, 204)
        status_after_delete = self.client.get(status_path, headers=self.auth(self.token_a)).json()
        self.assertEqual(status_after_delete["total_spent_pkr"], 0.0)
        self.assertEqual(status_after_delete["total_remaining_pkr"], 600.0)

        self.assertEqual(self.client.delete(f"/api/v1/budgets/{budget_id}", headers=self.auth(self.token_a)).status_code, 204)
        budgets_after_delete = self.client.get(
            f"/api/v1/budgets?month={now.month}&year={now.year}",
            headers=self.auth(self.token_a),
        ).json()
        self.assertFalse(any(item["budget_id"] == budget_id for item in budgets_after_delete))
        no_budget_status = self.client.get(status_path, headers=self.auth(self.token_a)).json()
        self.assertEqual(no_budget_status["overall_status"], "no_budget")
        self.assertEqual(no_budget_status["total_budget_pkr"], 0.0)


if __name__ == "__main__":
    unittest.main()
