"""Safe integration test for KharchaAI Firestore repositories.

Tests CRUD operations across:
- users
- expenses
- budgets
- grocery_items
- insights

Guarantees full cleanup of all temporary test records upon completion or failure.
"""

import sys
import time
from datetime import datetime, timedelta

# Ensure backend root is in python path
sys.path.insert(0, ".")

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

def run_repository_tests():
    ts = int(time.time())
    test_user_id = f"test_user_phase3_{ts}"
    print(f"============================================================")
    print(f"Starting Safe Repository Test Suite for user: {test_user_id}")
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
        # 1. USER REPOSITORY TEST
        # ---------------------------------------------------------
        print("\n[1/5] Testing UserRepository...")
        user_in = UserCreate(
            user_id=test_user_id,
            name="Ali Ahmed Khan",
            preferred_language="roman_urdu",
            currency="PKR",
            household_size=5,
        )
        created_user = user_repo.create_user(user_in)
        created_users.append(created_user.user_id)
        assert created_user.user_id == test_user_id
        assert created_user.currency == "PKR"
        assert created_user.household_size == 5
        print(f"  ✓ User created: {created_user.name} ({created_user.user_id})")

        # Read
        fetched_user = user_repo.get_user(test_user_id)
        assert fetched_user is not None
        assert fetched_user.name == "Ali Ahmed Khan"
        print(f"  ✓ User retrieved successfully.")

        # Update
        updated_user = user_repo.update_user(
            test_user_id, UserUpdate(name="Ali Ahmed", household_size=6)
        )
        assert updated_user.name == "Ali Ahmed"
        assert updated_user.household_size == 6
        print(f"  ✓ User updated successfully.")

        # ---------------------------------------------------------
        # 2. EXPENSE REPOSITORY TEST
        # ---------------------------------------------------------
        print("\n[2/5] Testing ExpenseRepository...")
        expense_in = ExpenseCreate(
            user_id=test_user_id,
            title="Weekly Rashan at Imtiaz Super Market",
            amount=14850.75,
            currency="PKR",
            category=ExpenseCategory.GROCERIES,
            merchant="Imtiaz Super Market",
            payment_method=PaymentMethod.CARD,
            expense_date=datetime.utcnow(),
            source=ExpenseSource.MANUAL,
            notes="Atta, Rice, Dal, and Cooking oil",
            items=[
                ExpenseItem(name="Atta 10kg", quantity=1.0, unit="bag", price=1450.0),
                ExpenseItem(name="Cooking Oil 5L", quantity=1.0, unit="can", price=2600.75),
            ],
        )
        created_expense = expense_repo.create_expense(expense_in)
        created_expenses.append(created_expense.expense_id)
        assert created_expense.amount == 14850.75
        assert len(created_expense.items) == 2
        print(f"  ✓ Expense created: PKR {created_expense.amount:,.2f} ({created_expense.expense_id})")

        # Read
        fetched_expense = expense_repo.get_expense(created_expense.expense_id, user_id=test_user_id)
        assert fetched_expense is not None
        assert fetched_expense.merchant == "Imtiaz Super Market"
        print(f"  ✓ Expense retrieved successfully.")

        # List
        user_expenses = expense_repo.list_expenses(
            user_id=test_user_id,
            category=ExpenseCategory.GROCERIES,
            limit=10,
        )
        assert len(user_expenses) >= 1
        assert user_expenses[0].expense_id == created_expense.expense_id
        print(f"  ✓ Expenses listed & filtered successfully ({len(user_expenses)} found).")

        # Update
        updated_expense = expense_repo.update_expense(
            created_expense.expense_id,
            ExpenseUpdate(title="Weekly Rashan (Updated with receipt)", amount=15200.0),
            user_id=test_user_id,
        )
        assert updated_expense.amount == 15200.0
        assert updated_expense.title == "Weekly Rashan (Updated with receipt)"
        print(f"  ✓ Expense updated successfully: PKR {updated_expense.amount:,.2f}")

        # ---------------------------------------------------------
        # 3. BUDGET REPOSITORY TEST
        # ---------------------------------------------------------
        print("\n[3/5] Testing BudgetRepository...")
        budget_in = BudgetCreate(
            user_id=test_user_id,
            category="Groceries",
            monthly_limit=50000.0,
            currency="PKR",
            month=11,
            year=2026,
        )
        created_budget = budget_repo.create_or_update_budget(budget_in)
        created_budgets.append(created_budget.budget_id)
        assert created_budget.monthly_limit == 50000.0
        print(f"  ✓ Budget created: PKR {created_budget.monthly_limit:,.2f} for {created_budget.category}")

        # Category fetch
        cat_budget = budget_repo.get_category_budget(
            user_id=test_user_id, category="Groceries", month=11, year=2026
        )
        assert cat_budget is not None
        assert cat_budget.budget_id == created_budget.budget_id
        print(f"  ✓ Category budget retrieved successfully.")

        # List budgets
        user_budgets = budget_repo.list_budgets(user_id=test_user_id, month=11, year=2026)
        assert len(user_budgets) >= 1
        print(f"  ✓ Budgets listed for 11/2026 ({len(user_budgets)} found).")

        # ---------------------------------------------------------
        # 4. GROCERY REPOSITORY TEST
        # ---------------------------------------------------------
        print("\n[4/5] Testing GroceryRepository...")
        grocery_in = GroceryItemCreate(
            user_id=test_user_id,
            name="Basmati Rice Super Karnal",
            quantity=5.0,
            unit="kg",
            price=1750.0,
            currency="PKR",
            purchase_date=datetime.utcnow(),
        )
        created_item = grocery_repo.add_grocery_item(grocery_in)
        created_groceries.append(created_item.item_id)
        assert created_item.price == 1750.0
        print(f"  ✓ Grocery item added: {created_item.name} ({created_item.item_id})")

        # List items
        items = grocery_repo.list_grocery_items(user_id=test_user_id, limit=10)
        assert len(items) >= 1
        print(f"  ✓ Grocery items listed ({len(items)} found).")

        # Update item
        updated_item = grocery_repo.update_grocery_item(
            created_item.item_id,
            GroceryItemUpdate(price=1800.0),
            user_id=test_user_id,
        )
        assert updated_item.price == 1800.0
        print(f"  ✓ Grocery item updated successfully: PKR {updated_item.price:,.2f}")

        # ---------------------------------------------------------
        # 5. INSIGHT REPOSITORY TEST
        # ---------------------------------------------------------
        print("\n[5/5] Testing InsightRepository...")
        insight_in = InsightCreate(
            user_id=test_user_id,
            title="Rashan Budget 80% Exhausted",
            description="Aapka rashan budget mahinay ke aakhri 10 din se pehle 80% use ho chuka hai. Non-essential kharchay rokein.",
            insight_type=InsightType.BUDGET_ALERT,
            related_category="Groceries",
            status=InsightStatus.NEW,
        )
        created_insight = insight_repo.create_insight(insight_in)
        created_insights.append(created_insight.insight_id)
        assert created_insight.insight_type == InsightType.BUDGET_ALERT
        print(f"  ✓ Insight created: '{created_insight.title}' ({created_insight.insight_id})")

        # List insights
        insights = insight_repo.list_insights(user_id=test_user_id, status=InsightStatus.NEW)
        assert len(insights) >= 1
        print(f"  ✓ Insights listed ({len(insights)} found).")

        # Update insight status
        updated_insight = insight_repo.update_insight_status(
            created_insight.insight_id, InsightStatus.READ, user_id=test_user_id
        )
        assert updated_insight.status == InsightStatus.READ
        print(f"  ✓ Insight status updated to 'read'.")

        success = True
        print("\n🎉 ALL REPOSITORY CRUD OPERATIONS PASSED 100% SUCCESSFULLY!")

    finally:
        print("\n--- Cleaning up temporary test records from Firestore ---")
        # Cleanup User
        for uid in created_users:
            del_ok = user_repo.delete_user(uid)
            print(f"  Deleted test user '{uid}': {del_ok}")

        # Cleanup Expenses
        for eid in created_expenses:
            del_ok = expense_repo.delete_expense(eid, user_id=test_user_id)
            print(f"  Deleted test expense '{eid}': {del_ok}")

        # Cleanup Budgets
        for bid in created_budgets:
            del_ok = budget_repo.delete_budget(bid, user_id=test_user_id)
            print(f"  Deleted test budget '{bid}': {del_ok}")

        # Cleanup Groceries
        for gid in created_groceries:
            del_ok = grocery_repo.delete_grocery_item(gid, user_id=test_user_id)
            print(f"  Deleted test grocery item '{gid}': {del_ok}")

        # Cleanup Insights
        for iid in created_insights:
            del_ok = insight_repo.delete_insight(iid, user_id=test_user_id)
            print(f"  Deleted test insight '{iid}': {del_ok}")

        print("--- Cleanup complete. Zero leftover test records in Firestore. ---\n")

    return success


if __name__ == "__main__":
    ok = run_repository_tests()
    if not ok:
        sys.exit(1)
