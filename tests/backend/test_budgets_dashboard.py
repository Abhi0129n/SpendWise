"""Integration tests for budgets utilization math, dashboard summary, and user isolation."""

from decimal import Decimal


def _get_category_id(client, headers, name: str, cat_type: str) -> int:
    """Lookup a seeded category ID by name and type."""
    categories = client.get(f"/api/categories?type={cat_type}", headers=headers).json()
    for cat in categories:
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} ({cat_type}) not found")


def test_budget_creation_and_utilization_math(
    client, user_a_headers, user_b_headers
):
    """Budgets compute spent_amount, remaining_amount, and percentage_used strictly for user & period."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining", "expense")
    travel_id = _get_category_id(client, user_a_headers, "Transportation", "expense")
    salary_id = _get_category_id(client, user_a_headers, "Salary", "income")

    # Reject income category for a budget
    bad_cat = client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": salary_id,
            "amount": "5000.00",
            "start_date": "2026-10-01",
            "end_date": "2026-10-31",
        },
    )
    assert bad_cat.status_code == 400

    # Reject invalid date range
    bad_dates = client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "amount": "1000.00",
            "start_date": "2026-10-15",
            "end_date": "2026-10-01",
        },
    )
    assert bad_dates.status_code == 422

    # User A creates Food budget (1000.00) and Travel budget (200.00) for Oct 2026
    food_budget_resp = client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "amount": "1000.00",
            "period": "monthly",
            "start_date": "2026-10-01",
            "end_date": "2026-10-31",
            "alert_threshold": "80.00",
        },
    )
    assert food_budget_resp.status_code == 201
    assert Decimal(food_budget_resp.json()["spent_amount"]) == Decimal("0.00")

    travel_budget_resp = client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": travel_id,
            "amount": "200.00",
            "period": "monthly",
            "start_date": "2026-10-01",
            "end_date": "2026-10-31",
        },
    )
    assert travel_budget_resp.status_code == 201

    # Matching Food expenses inside Oct 2026: 250.25 + 149.75 = 400.00 (40.00%)
    for amount, tx_date in [("250.25", "2026-10-05"), ("149.75", "2026-10-20")]:
        client.post(
            "/api/transactions",
            headers=user_a_headers,
            json={
                "category_id": food_id,
                "type": "expense",
                "amount": amount,
                "transaction_date": tx_date,
            },
        )

    # Out-of-window Food expense (Nov 2026) must NOT affect Oct budget
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "900.00",
            "transaction_date": "2026-11-01",
        },
    )

    # Overspent Travel expense in Oct 2026: 250.00 on 200.00 budget -> remaining -50.00, 125.00%
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": travel_id,
            "type": "expense",
            "amount": "250.00",
            "transaction_date": "2026-10-12",
        },
    )

    # User B adds a Food expense in Oct 2026 -> must NOT leak into User A's budget
    client.post(
        "/api/transactions",
        headers=user_b_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "500.00",
            "transaction_date": "2026-10-10",
        },
    )

    budgets_a = client.get("/api/budgets", headers=user_a_headers).json()
    assert len(budgets_a) == 2

    by_cat = {b["category_id"]: b for b in budgets_a}
    food_b = by_cat[food_id]
    assert Decimal(food_b["spent_amount"]) == Decimal("400.00")
    assert Decimal(food_b["remaining_amount"]) == Decimal("600.00")
    assert Decimal(food_b["percentage_used"]) == Decimal("40.00")

    travel_b = by_cat[travel_id]
    assert Decimal(travel_b["spent_amount"]) == Decimal("250.00")
    assert Decimal(travel_b["remaining_amount"]) == Decimal("-50.00")
    assert Decimal(travel_b["percentage_used"]) == Decimal("125.00")

    # User B has zero budgets
    assert client.get("/api/budgets", headers=user_b_headers).json() == []


def test_dashboard_summary_reconciliation_and_isolation(
    client, user_a_headers, user_b_headers
):
    """GET /api/dashboard/summary reconciles totals, breakdown percentages, and top 5 recent items."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining", "expense")
    bills_id = _get_category_id(client, user_a_headers, "Bills & Utilities", "expense")
    salary_id = _get_category_id(client, user_a_headers, "Salary", "income")

    # Invalid month query -> 422
    assert (
        client.get(
            "/api/dashboard/summary?month=2026-13", headers=user_a_headers
        ).status_code
        == 422
    )

    # Empty month returns zeroes cleanly
    empty_summary = client.get(
        "/api/dashboard/summary?month=2026-01", headers=user_a_headers
    ).json()
    assert Decimal(empty_summary["total_income"]) == Decimal("0.00")
    assert Decimal(empty_summary["total_expense"]) == Decimal("0.00")
    assert Decimal(empty_summary["net_savings"]) == Decimal("0.00")
    assert empty_summary["category_breakdown"] == []
    assert empty_summary["recent_transactions"] == []

    # Populate 6 transactions for User A in 2026-11
    tx_payloads = [
        {
            "category_id": salary_id,
            "type": "income",
            "amount": "10000.00",
            "description": "Salary",
            "transaction_date": "2026-11-01",
        },
        {
            "category_id": food_id,
            "type": "expense",
            "amount": "300.00",
            "description": "Groceries 1",
            "transaction_date": "2026-11-03",
        },
        {
            "category_id": food_id,
            "type": "expense",
            "amount": "450.00",
            "description": "Groceries 2",
            "transaction_date": "2026-11-08",
        },
        {
            "category_id": bills_id,
            "type": "expense",
            "amount": "200.00",
            "description": "Electricity",
            "transaction_date": "2026-11-12",
        },
        {
            "category_id": None,
            "type": "expense",
            "amount": "50.00",
            "description": "Misc cash",
            "transaction_date": "2026-11-15",
        },
        {
            "category_id": salary_id,
            "type": "income",
            "amount": "500.50",
            "description": "Bonus",
            "transaction_date": "2026-11-20",
        },
    ]
    for item in tx_payloads:
        resp = client.post("/api/transactions", headers=user_a_headers, json=item)
        assert resp.status_code == 201

    # Add Dec 2026 transaction for User A (must not affect Nov 2026 summary)
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "777.00",
            "description": "December dinner",
            "transaction_date": "2026-12-02",
        },
    )

    # Add Nov 2026 transaction for User B (must not affect User A)
    client.post(
        "/api/transactions",
        headers=user_b_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "9999.00",
            "description": "User B Nov expense",
            "transaction_date": "2026-11-18",
        },
    )

    summary = client.get(
        "/api/dashboard/summary?month=2026-11", headers=user_a_headers
    ).json()

    assert summary["month"] == "2026-11"
    assert Decimal(summary["total_income"]) == Decimal("10500.50")
    assert Decimal(summary["total_expense"]) == Decimal("1000.00")
    assert Decimal(summary["net_savings"]) == Decimal("9500.50")

    breakdown = summary["category_breakdown"]
    assert len(breakdown) == 3
    assert breakdown[0]["category_name"] == "Food & Dining"
    assert Decimal(breakdown[0]["total"]) == Decimal("750.00")
    assert Decimal(breakdown[0]["percentage"]) == Decimal("75.00")

    assert breakdown[1]["category_name"] == "Bills & Utilities"
    assert Decimal(breakdown[1]["total"]) == Decimal("200.00")
    assert Decimal(breakdown[1]["percentage"]) == Decimal("20.00")

    assert breakdown[2]["category_name"] == "Uncategorized"
    assert breakdown[2]["category_id"] is None
    assert Decimal(breakdown[2]["total"]) == Decimal("50.00")
    assert Decimal(breakdown[2]["percentage"]) == Decimal("5.00")

    # Sum of category breakdown equals total_expense
    assert sum(Decimal(item["total"]) for item in breakdown) == Decimal(
        summary["total_expense"]
    )

    # Recent transactions capped at 5 and ordered newest-first
    recent = summary["recent_transactions"]
    assert len(recent) == 5
    assert [tx["description"] for tx in recent] == [
        "Bonus",
        "Misc cash",
        "Electricity",
        "Groceries 2",
        "Groceries 1",
    ]

    # User B summary is completely isolated
    summary_b = client.get(
        "/api/dashboard/summary?month=2026-11", headers=user_b_headers
    ).json()
    assert Decimal(summary_b["total_income"]) == Decimal("0.00")
    assert Decimal(summary_b["total_expense"]) == Decimal("9999.00")
    assert len(summary_b["recent_transactions"]) == 1
