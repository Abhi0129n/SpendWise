"""Integration tests for default category seeding and /api/categories endpoints."""

from app.models.category import Category
from app.services.category_service import (
    DEFAULT_EXPENSE_CATEGORIES,
    DEFAULT_INCOME_CATEGORIES,
    seed_default_categories,
)

EXPECTED_EXPENSE_NAMES = {name for name, _, _ in DEFAULT_EXPENSE_CATEGORIES}
EXPECTED_INCOME_NAMES = {name for name, _, _ in DEFAULT_INCOME_CATEGORIES}


def test_startup_seeding_and_idempotency(client, db_session, user_a_headers):
    """Startup lifespan seeds all 14 global categories and repeated seeding is idempotent."""
    resp = client.get("/api/categories", headers=user_a_headers)
    assert resp.status_code == 200
    categories = resp.json()

    expense_names = {c["name"] for c in categories if c["type"] == "expense"}
    income_names = {c["name"] for c in categories if c["type"] == "income"}
    assert expense_names == EXPECTED_EXPENSE_NAMES
    assert income_names == EXPECTED_INCOME_NAMES
    assert all(c["is_default"] is True for c in categories)

    # Re-running seed_default_categories must insert 0 duplicates
    second_run = seed_default_categories(db_session)
    assert second_run == []
    total_defaults = db_session.query(Category).filter(Category.user_id.is_(None)).count()
    assert total_defaults == 14


def test_list_categories_type_filter_and_auth(client, user_a_headers):
    """GET /api/categories requires auth and filters cleanly by type."""
    assert client.get("/api/categories").status_code == 401

    expense_resp = client.get("/api/categories?type=expense", headers=user_a_headers)
    assert expense_resp.status_code == 200
    expenses = expense_resp.json()
    assert len(expenses) == 9
    assert all(item["type"] == "expense" for item in expenses)

    income_resp = client.get("/api/categories?type=income", headers=user_a_headers)
    assert income_resp.status_code == 200
    incomes = income_resp.json()
    assert len(incomes) == 5
    assert all(item["type"] == "income" for item in incomes)


def test_create_custom_category_and_duplicate_rejection(
    client, user_a_headers, user_b_headers
):
    """Custom categories enforce case-insensitive (user_id, name, type) uniqueness."""
    create_resp = client.post(
        "/api/categories",
        headers=user_a_headers,
        json={
            "name": "Coffee & Snacks",
            "type": "expense",
            "icon": "coffee",
            "color": "#78350F",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["name"] == "Coffee & Snacks"
    assert created["type"] == "expense"
    assert created["is_default"] is False

    # Case-insensitive duplicate for same user & type -> 400
    dup_resp = client.post(
        "/api/categories",
        headers=user_a_headers,
        json={"name": "  coffee & snacks ", "type": "expense"},
    )
    assert dup_resp.status_code == 400

    # Same name under different type ("income") is allowed
    diff_type_resp = client.post(
        "/api/categories",
        headers=user_a_headers,
        json={"name": "Coffee & Snacks", "type": "income"},
    )
    assert diff_type_resp.status_code == 201

    # Another user can create the same custom category name & type
    user_b_resp = client.post(
        "/api/categories",
        headers=user_b_headers,
        json={"name": "Coffee & Snacks", "type": "expense"},
    )
    assert user_b_resp.status_code == 201

    # User B should NOT see User A's custom income category
    user_b_list = client.get("/api/categories", headers=user_b_headers).json()
    assert not any(
        c["name"] == "Coffee & Snacks" and c["type"] == "income" for c in user_b_list
    )


def test_delete_category_ownership_and_default_protection(
    client, user_a_headers, user_b_headers
):
    """Users can delete only their own custom categories; defaults return 403 and others 404."""
    categories = client.get("/api/categories", headers=user_a_headers).json()
    default_id = categories[0]["id"]

    # Deleting default category -> 403 Forbidden
    del_default = client.delete(
        f"/api/categories/{default_id}", headers=user_a_headers
    )
    assert del_default.status_code == 403

    # Create custom category for User A
    custom = client.post(
        "/api/categories",
        headers=user_a_headers,
        json={"name": "Pet Care", "type": "expense"},
    ).json()
    custom_id = custom["id"]

    # User B cannot delete User A's custom category -> 404 Not Found
    del_other = client.delete(f"/api/categories/{custom_id}", headers=user_b_headers)
    assert del_other.status_code == 404

    # Non-existent category -> 404 Not Found
    del_missing = client.delete("/api/categories/999999", headers=user_a_headers)
    assert del_missing.status_code == 404

    # User A deletes own custom category -> 204 No Content
    del_own = client.delete(f"/api/categories/{custom_id}", headers=user_a_headers)
    assert del_own.status_code == 204

    remaining_ids = {
        c["id"] for c in client.get("/api/categories", headers=user_a_headers).json()
    }
    assert custom_id not in remaining_ids
