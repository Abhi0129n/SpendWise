"""Integration tests for /api/transactions CRUD, filters, decimal precision, and isolation."""

from decimal import Decimal


def _get_category_id(client, headers, name: str, cat_type: str) -> int:
    """Lookup a seeded category ID by name and type."""
    categories = client.get(f"/api/categories?type={cat_type}", headers=headers).json()
    for cat in categories:
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} ({cat_type}) not found")


def test_create_transaction_defaults_decimal_precision_and_validation(
    client, user_a_headers, user_b_headers
):
    """POST /api/transactions defaults currency to INR, enforces Decimal(2), and validates categories."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining", "expense")
    salary_id = _get_category_id(client, user_a_headers, "Salary", "income")

    # Valid creation with default currency and exact 2 decimal places
    resp = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "149.75",
            "description": "Team lunch",
            "notes": "Split bill",
            "transaction_date": "2026-12-10",
        },
    )
    assert resp.status_code == 201
    tx = resp.json()
    assert tx["currency"] == "INR"
    assert Decimal(tx["amount"]) == Decimal("149.75")
    assert tx["category_id"] == food_id
    assert tx["description"] == "Team lunch"

    # Reject > 2 decimal places
    bad_precision = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "12.345",
            "transaction_date": "2026-12-10",
        },
    )
    assert bad_precision.status_code == 422

    # Reject non-positive amount
    zero_amount = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "0.00",
            "transaction_date": "2026-12-10",
        },
    )
    assert zero_amount.status_code == 422

    # Reject mismatched category type (income category on expense transaction)
    mismatch = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": salary_id,
            "type": "expense",
            "amount": "50.00",
            "transaction_date": "2026-12-10",
        },
    )
    assert mismatch.status_code == 400

    # Reject another user's custom category
    user_b_cat = client.post(
        "/api/categories",
        headers=user_b_headers,
        json={"name": "Private B", "type": "expense"},
    ).json()
    forbidden_cat = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": user_b_cat["id"],
            "type": "expense",
            "amount": "25.00",
            "transaction_date": "2026-12-10",
        },
    )
    assert forbidden_cat.status_code == 404


def test_list_transactions_ordering_filters_and_pagination(
    client, user_a_headers, user_b_headers
):
    """GET /api/transactions supports ordering, search, type, category, date range, and pagination."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining", "expense")
    travel_id = _get_category_id(client, user_a_headers, "Transportation", "expense")
    salary_id = _get_category_id(client, user_a_headers, "Salary", "income")

    entries = [
        {
            "category_id": food_id,
            "type": "expense",
            "amount": "120.00",
            "description": "Morning Coffee",
            "transaction_date": "2026-12-01",
        },
        {
            "category_id": travel_id,
            "type": "expense",
            "amount": "350.50",
            "description": "Metro Card Recharge",
            "transaction_date": "2026-12-05",
        },
        {
            "category_id": food_id,
            "type": "expense",
            "amount": "450.00",
            "description": "Evening coffee with friends",
            "transaction_date": "2026-12-05",
        },
        {
            "category_id": salary_id,
            "type": "income",
            "amount": "50000.00",
            "description": "December Salary",
            "transaction_date": "2026-12-10",
        },
    ]
    created_ids = []
    for entry in entries:
        resp = client.post("/api/transactions", headers=user_a_headers, json=entry)
        assert resp.status_code == 201
        created_ids.append(resp.json()["id"])

    # Also create a transaction for User B to confirm isolation
    client.post(
        "/api/transactions",
        headers=user_b_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "999.00",
            "description": "User B Coffee",
            "transaction_date": "2026-12-12",
        },
    )

    # Default order: transaction_date DESC, id DESC
    all_tx = client.get("/api/transactions", headers=user_a_headers).json()
    assert [tx["id"] for tx in all_tx] == [
        created_ids[3],
        created_ids[2],
        created_ids[1],
        created_ids[0],
    ]

    # Case-insensitive description search
    search_res = client.get(
        "/api/transactions?search=COFFEE", headers=user_a_headers
    ).json()
    assert len(search_res) == 2
    assert {tx["id"] for tx in search_res} == {created_ids[0], created_ids[2]}

    # Category & type filters
    travel_res = client.get(
        f"/api/transactions?category_id={travel_id}&type=expense",
        headers=user_a_headers,
    ).json()
    assert len(travel_res) == 1
    assert travel_res[0]["id"] == created_ids[1]

    # Date range filter
    range_res = client.get(
        "/api/transactions?start_date=2026-12-05&end_date=2026-12-05",
        headers=user_a_headers,
    ).json()
    assert [tx["id"] for tx in range_res] == [created_ids[2], created_ids[1]]

    # Pagination
    paged = client.get(
        "/api/transactions?limit=2&offset=1", headers=user_a_headers
    ).json()
    assert [tx["id"] for tx in paged] == [created_ids[2], created_ids[1]]


def test_transaction_single_update_delete_and_user_isolation(
    client, user_a_headers, user_b_headers
):
    """GET/PUT/DELETE /api/transactions/{id} enforce strict user ownership."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining", "expense")
    travel_id = _get_category_id(client, user_a_headers, "Transportation", "expense")
    salary_id = _get_category_id(client, user_a_headers, "Salary", "income")

    created = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "88.25",
            "description": "Dinner",
            "transaction_date": "2026-12-08",
        },
    ).json()
    tx_id = created["id"]

    # User B cannot view, update, or delete User A's transaction
    assert client.get(f"/api/transactions/{tx_id}", headers=user_b_headers).status_code == 404
    assert (
        client.put(
            f"/api/transactions/{tx_id}",
            headers=user_b_headers,
            json={"amount": "10.00"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/transactions/{tx_id}", headers=user_b_headers).status_code == 404

    # User A cannot update to a mismatched category/type
    bad_update = client.put(
        f"/api/transactions/{tx_id}",
        headers=user_a_headers,
        json={"category_id": salary_id},
    )
    assert bad_update.status_code == 400

    # User A updates transaction cleanly
    upd_resp = client.put(
        f"/api/transactions/{tx_id}",
        headers=user_a_headers,
        json={
            "category_id": travel_id,
            "type": "expense",
            "amount": "199.95",
            "currency": "usd",
            "description": "Cab ride",
            "transaction_date": "2026-12-09",
        },
    )
    assert upd_resp.status_code == 200
    updated = upd_resp.json()
    assert updated["category_id"] == travel_id
    assert Decimal(updated["amount"]) == Decimal("199.95")
    assert updated["currency"] == "USD"
    assert updated["description"] == "Cab ride"

    # Single get reflects update
    fetched = client.get(f"/api/transactions/{tx_id}", headers=user_a_headers)
    assert fetched.status_code == 200
    assert Decimal(fetched.json()["amount"]) == Decimal("199.95")

    # Delete removes transaction
    del_resp = client.delete(f"/api/transactions/{tx_id}", headers=user_a_headers)
    assert del_resp.status_code == 204
    assert client.get(f"/api/transactions/{tx_id}", headers=user_a_headers).status_code == 404
