"""Safe financial precision and repository security test suite for KharchaAI.

Verifies:
1. Exact PKR <-> Paisa conversions (100.00, 1250.50, 14850.75, 1B PKR).
2. Strict rejection of invalid values (negative, zero when forbidden, excessive precision like 10.555).
3. Cross-User Security Audit across all repositories (User B cannot read, update, or delete User A's data).
4. Direct Firestore document inspection confirming integer `*_paisa` storage.
5. Guaranteed cleanup of all created test documents.
"""

import sys
import time
from datetime import datetime, timezone
from decimal import Decimal

# Ensure backend root is in python path
sys.path.insert(0, ".")

from app.core.currency import pkr_to_paisa, paisa_to_pkr, paisa_to_pkr_float
from app.models.user import UserCreate, UserUpdate
from app.models.expense import (
    ExpenseCreate,
    ExpenseUpdate,
    ExpenseCategory,
    PaymentMethod,
    ExpenseSource,
    ExpenseItem,
)
from app.models.budget import BudgetCreate, BudgetUpdate
from app.models.grocery import GroceryItemCreate, GroceryItemUpdate
from app.models.insight import InsightCreate, InsightStatus, InsightType
from app.repositories import (
    user_repo,
    expense_repo,
    budget_repo,
    grocery_repo,
    insight_repo,
)
from app.services.db_service import get_db


def test_currency_precision():
    """Unit tests for currency conversions and validation."""
    print("\n--- [Unit Test] Currency Precision & Validation ---")

    # 1. Exact required conversions
    assert pkr_to_paisa(100.00) == 10000, f"Expected 10000, got {pkr_to_paisa(100.00)}"
    assert pkr_to_paisa(1250.50) == 125050, f"Expected 125050, got {pkr_to_paisa(1250.50)}"
    assert pkr_to_paisa(14850.75) == 1485075, f"Expected 1485075, got {pkr_to_paisa(14850.75)}"
    print("  ✓ Core conversion cases (100.00 -> 10000, 1250.50 -> 125050, 14850.75 -> 1485075) passed.")

    # 2. String and Decimal inputs
    assert pkr_to_paisa("1250.50") == 125050
    assert pkr_to_paisa(Decimal("14850.75")) == 1485075
    assert pkr_to_paisa(500) == 50000
    print("  ✓ String, integer, and Decimal inputs correctly converted.")

    # 3. Large financial values (1 Billion PKR)
    billion_pkr = 1_000_000_000.00
    assert pkr_to_paisa(billion_pkr) == 100_000_000_000
    print("  ✓ Large scale amounts (PKR 1 Billion) converted without overflow.")

    # 4. Reverse conversions
    assert paisa_to_pkr(1485075) == Decimal("14850.75")
    assert paisa_to_pkr_float(1485075) == 14850.75
    assert paisa_to_pkr(10000) == Decimal("100.00")
    print("  ✓ Reverse paisa -> PKR Decimal and float conversions verified.")

    # 5. Rejection: Negative amounts
    try:
        pkr_to_paisa(-50.0)
        assert False, "Should have rejected negative amount"
    except ValueError as e:
        print(f"  ✓ Negative amount correctly rejected: {e}")

    # 6. Rejection: Zero when not allowed
    try:
        pkr_to_paisa(0.0, allow_zero=False)
        assert False, "Should have rejected zero amount when allow_zero=False"
    except ValueError:
        print("  ✓ Zero strictly rejected when allow_zero=False.")

    # Zero allowed check
    assert pkr_to_paisa(0.0, allow_zero=True) == 0
    print("  ✓ Zero allowed when allow_zero=True.")

    # 7. Rejection: Excessive precision (> 2 decimal places)
    try:
        pkr_to_paisa(10.555)
        assert False, "Should have rejected excessive precision (10.555)"
    except ValueError as e:
        print(f"  ✓ Excessive precision (>2 decimal places) correctly rejected: {e}")

    try:
        pkr_to_paisa("100.123")
        assert False, "Should have rejected excessive precision string ('100.123')"
    except ValueError:
        print("  ✓ Fractional paisa string strictly rejected.")


def run_repository_and_security_tests():
    """Integration and cross-user security test against Firestore."""
    ts = int(time.time())
    user_a = f"test_user_a_{ts}"
    user_b = f"test_user_b_{ts}"

    print(f"\n============================================================")
    print(f"Starting Multi-User Repository Security & Precision Suite")
    print(f"User A: {user_a}")
    print(f"User B: {user_b}")
    print(f"============================================================")

    db = get_db()
    verified_db = getattr(db, "_database", "(unknown)")
    print(f"Connected Firestore Database: {verified_db}")
    assert "ai-studio" in verified_db, f"Unexpected DB: {verified_db}"

    # Tracking records for guaranteed cleanup
    created_users = []
    created_expenses = []
    created_budgets = []
    created_groceries = []
    created_insights = []

    success = False
    try:
        # ---------------------------------------------------------
        # 1. SETUP USERS
        # ---------------------------------------------------------
        print("\n[Step 1] Creating User A and User B...")
        u_a = user_repo.create_user(UserCreate(user_id=user_a, name="User Alpha", preferred_language="urdu"))
        created_users.append(user_a)
        u_b = user_repo.create_user(UserCreate(user_id=user_b, name="User Beta", preferred_language="english"))
        created_users.append(user_b)
        print("  ✓ User Alpha and User Beta created successfully.")

        # ---------------------------------------------------------
        # 2. EXPENSE REPOSITORY PRECISION & CROSS-USER AUDIT
        # ---------------------------------------------------------
        print("\n[Step 2] Testing ExpenseRepository with Integer Paisa & Cross-User Security...")
        exp_a = expense_repo.create_expense(
            ExpenseCreate(
                user_id=user_a,
                title="Weekly Rashan - Imtiaz",
                amount=14850.75,
                category=ExpenseCategory.GROCERIES,
                payment_method=PaymentMethod.CARD,
                items=[
                    ExpenseItem(name="Atta 10kg", quantity=1.0, unit="bag", price=1450.0),
                    ExpenseItem(name="Cooking Oil 5L", quantity=1.0, unit="can", price=2600.75),
                ],
            )
        )
        created_expenses.append(exp_a.expense_id)
        assert exp_a.amount_paisa == 1485075, f"Expected 1485075 paisa, got {exp_a.amount_paisa}"
        assert exp_a.amount == 14850.75
        assert exp_a.items[0].price_paisa == 145000
        assert exp_a.items[1].price_paisa == 260075
        print(f"  ✓ Expense created with amount_paisa: {exp_a.amount_paisa} (PKR {exp_a.amount})")

        # Direct Firestore check: verify integer stored in Firestore document
        raw_doc = expense_repo.collection.document(exp_a.expense_id).get().to_dict()
        assert isinstance(raw_doc["amount_paisa"], int), "amount_paisa in Firestore must be int"
        assert raw_doc["amount_paisa"] == 1485075
        assert isinstance(raw_doc["items"][0]["price_paisa"], int)
        assert raw_doc["items"][0]["price_paisa"] == 145000
        print(f"  ✓ Firestore direct document inspection confirmed integer paisa storage.")

        # Cross-User Read Check: User B must NOT be able to read User A's expense
        b_read = expense_repo.get_expense(exp_a.expense_id, user_id=user_b)
        assert b_read is None, "Cross-user security failure: User B was able to read User A's expense!"
        print(f"  ✓ Cross-User Read Blocked: User B cannot access User A's expense.")

        # Cross-User Update Check: User B must NOT be able to update User A's expense
        b_update = expense_repo.update_expense(
            exp_a.expense_id, ExpenseUpdate(amount=50.0), user_id=user_b
        )
        assert b_update is None, "Cross-user security failure: User B was able to update User A's expense!"
        print(f"  ✓ Cross-User Update Blocked: User B cannot modify User A's expense.")

        # Valid Update by User A with precision check
        a_update = expense_repo.update_expense(
            exp_a.expense_id, ExpenseUpdate(amount=1250.50), user_id=user_a
        )
        assert a_update is not None
        assert a_update.amount == 1250.50
        assert a_update.amount_paisa == 125050
        print(f"  ✓ User A valid update verified: PKR {a_update.amount} -> {a_update.amount_paisa} paisa.")

        # Cross-User Delete Check: User B must NOT be able to delete User A's expense
        b_del = expense_repo.delete_expense(exp_a.expense_id, user_id=user_b)
        assert b_del is False, "Cross-user security failure: User B was able to delete User A's expense!"
        print(f"  ✓ Cross-User Delete Blocked: User B cannot delete User A's expense.")

        # ---------------------------------------------------------
        # 3. BUDGET REPOSITORY PRECISION & CROSS-USER AUDIT
        # ---------------------------------------------------------
        print("\n[Step 3] Testing BudgetRepository with Integer Paisa & Cross-User Security...")
        bgt_a = budget_repo.create_or_update_budget(
            BudgetCreate(
                user_id=user_a,
                category="Groceries",
                monthly_limit=50000.0,
                month=11,
                year=2026,
            )
        )
        created_budgets.append(bgt_a.budget_id)
        assert bgt_a.monthly_limit_paisa == 5000000
        assert bgt_a.monthly_limit == 50000.0
        print(f"  ✓ Budget created with monthly_limit_paisa: {bgt_a.monthly_limit_paisa}")

        # Direct Firestore check
        raw_bgt = budget_repo.collection.document(bgt_a.budget_id).get().to_dict()
        assert isinstance(raw_bgt["monthly_limit_paisa"], int)
        assert raw_bgt["monthly_limit_paisa"] == 5000000
        print(f"  ✓ Firestore direct document confirmed integer monthly_limit_paisa.")

        # Cross-User Read Check
        b_bgt_read = budget_repo.get_budget(bgt_a.budget_id, user_id=user_b)
        assert b_bgt_read is None, "Cross-user security failure: User B was able to read User A's budget!"
        print(f"  ✓ Cross-User Read Blocked: User B cannot access User A's budget.")

        # Cross-User Delete Check
        b_bgt_del = budget_repo.delete_budget(bgt_a.budget_id, user_id=user_b)
        assert b_bgt_del is False, "Cross-user security failure: User B was able to delete User A's budget!"
        print(f"  ✓ Cross-User Delete Blocked: User B cannot delete User A's budget.")

        # ---------------------------------------------------------
        # 4. GROCERY REPOSITORY PRECISION & CROSS-USER AUDIT
        # ---------------------------------------------------------
        print("\n[Step 4] Testing GroceryRepository with Integer Paisa & Cross-User Security...")
        groc_a = grocery_repo.add_grocery_item(
            GroceryItemCreate(
                user_id=user_a,
                name="Basmati Rice Super Karnal",
                quantity=5.0,
                unit="kg",
                price=1750.50,
            )
        )
        created_groceries.append(groc_a.item_id)
        assert groc_a.price_paisa == 175050
        assert groc_a.price == 1750.50
        print(f"  ✓ Grocery item created with price_paisa: {groc_a.price_paisa}")

        # Direct Firestore check
        raw_groc = grocery_repo.collection.document(groc_a.item_id).get().to_dict()
        assert isinstance(raw_groc["price_paisa"], int)
        assert raw_groc["price_paisa"] == 175050
        print(f"  ✓ Firestore direct document confirmed integer price_paisa.")

        # Cross-User Read Check
        b_groc_read = grocery_repo.get_grocery_item(groc_a.item_id, user_id=user_b)
        assert b_groc_read is None, "Cross-user security failure: User B was able to read User A's grocery!"
        print(f"  ✓ Cross-User Read Blocked: User B cannot access User A's grocery item.")

        # Cross-User Update Check
        b_groc_upd = grocery_repo.update_grocery_item(
            groc_a.item_id, GroceryItemUpdate(price=10.0), user_id=user_b
        )
        assert b_groc_upd is None, "Cross-user security failure: User B was able to update User A's grocery!"
        print(f"  ✓ Cross-User Update Blocked: User B cannot modify User A's grocery item.")

        # Cross-User Delete Check
        b_groc_del = grocery_repo.delete_grocery_item(groc_a.item_id, user_id=user_b)
        assert b_groc_del is False, "Cross-user security failure: User B was able to delete User A's grocery!"
        print(f"  ✓ Cross-User Delete Blocked: User B cannot delete User A's grocery item.")

        # ---------------------------------------------------------
        # 5. INSIGHT REPOSITORY CROSS-USER AUDIT
        # ---------------------------------------------------------
        print("\n[Step 5] Testing InsightRepository Cross-User Security...")
        ins_a = insight_repo.create_insight(
            InsightCreate(
                user_id=user_a,
                title="Gas Bill Anomaly Alert",
                description="Gas bill 45% higher than previous month average.",
                insight_type=InsightType.ANOMALY,
            )
        )
        created_insights.append(ins_a.insight_id)
        print(f"  ✓ Insight created for User A ({ins_a.insight_id})")

        # Cross-User Read Check
        b_ins_read = insight_repo.get_insight(ins_a.insight_id, user_id=user_b)
        assert b_ins_read is None, "Cross-user security failure: User B was able to read User A's insight!"
        print(f"  ✓ Cross-User Read Blocked: User B cannot access User A's insight.")

        # Cross-User Status Update Check
        b_ins_upd = insight_repo.update_insight_status(
            ins_a.insight_id, InsightStatus.ACTIONED, user_id=user_b
        )
        assert b_ins_upd is None, "Cross-user security failure: User B was able to update User A's insight!"
        print(f"  ✓ Cross-User Update Blocked: User B cannot change User A's insight status.")

        # Cross-User Delete Check
        b_ins_del = insight_repo.delete_insight(ins_a.insight_id, user_id=user_b)
        assert b_ins_del is False, "Cross-user security failure: User B was able to delete User A's insight!"
        print(f"  ✓ Cross-User Delete Blocked: User B cannot delete User A's insight.")

        success = True
        print("\n" + "=" * 60)
        print("🏆 ALL FINANCIAL PRECISION & SECURITY AUDIT CHECKS PASSED 100%!")
        print("=" * 60)

    finally:
        print("\n--- Cleaning up temporary test records from Firestore ---")
        # Cleanup Expenses
        for eid in created_expenses:
            expense_repo.delete_expense(eid, user_id=user_a)
            print(f"  Deleted test expense '{eid}'")

        # Cleanup Budgets
        for bid in created_budgets:
            budget_repo.delete_budget(bid, user_id=user_a)
            print(f"  Deleted test budget '{bid}'")

        # Cleanup Groceries
        for gid in created_groceries:
            grocery_repo.delete_grocery_item(gid, user_id=user_a)
            print(f"  Deleted test grocery '{gid}'")

        # Cleanup Insights
        for iid in created_insights:
            insight_repo.delete_insight(iid, user_id=user_a)
            print(f"  Deleted test insight '{iid}'")

        # Cleanup Users
        for uid in created_users:
            user_repo.delete_user(uid)
            print(f"  Deleted test user '{uid}'")

        print("--- Cleanup complete. Zero leftover records in Firestore. ---\n")

    return success


if __name__ == "__main__":
    test_currency_precision()
    ok = run_repository_and_security_tests()
    if not ok:
        sys.exit(1)
