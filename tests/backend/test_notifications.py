"""Integration tests for real-time budget threshold monitoring, notifications, and Web Push."""

from datetime import date
from decimal import Decimal
import json
from unittest.mock import MagicMock, patch

from pywebpush import WebPushException


def _get_category_id(client, headers, name: str, cat_type: str = "expense") -> int:
    categories = client.get(f"/api/categories?type={cat_type}", headers=headers).json()
    for cat in categories:
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} not found")


def test_monthly_budget_threshold_progression_and_deduplication(client, user_a_headers):
    """Test 50% (none) -> 80% (warning) -> 95% (no dup) -> 100% (reached) -> 105% (exceeded) -> no dup."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining")
    today = date.today().isoformat()

    # Configure overall monthly budget ₹10,000 with 80% warning threshold
    pref_resp = client.put(
        "/api/notifications/preferences",
        headers=user_a_headers,
        json={"monthly_budget_amount": "10000.00", "warning_threshold": "80.00"},
    )
    assert pref_resp.status_code == 200

    # 1. Spending ₹5,000 (50%) -> No notification
    r1 = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "5000.00",
            "description": "Groceries",
            "transaction_date": today,
        },
    )
    assert r1.status_code == 201
    assert client.get("/api/notifications", headers=user_a_headers).json() == []

    # 2. Add ₹3,000 -> total ₹8,000 (80%) -> Warning notification
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "3000.00",
            "description": "Dining",
            "transaction_date": today,
        },
    )
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 1
    assert notifs[0]["type"] == "budget_warning"
    assert Decimal(notifs[0]["spent_amount"]) == Decimal("8000.00")
    assert Decimal(notifs[0]["budget_amount"]) == Decimal("10000.00")

    # 3. Add ₹1,500 -> total ₹9,500 (95%) -> No duplicate warning
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "1500.00",
            "description": "Snacks",
            "transaction_date": today,
        },
    )
    assert len(client.get("/api/notifications", headers=user_a_headers).json()) == 1

    # 4. Add ₹500 -> total ₹10,000 (100%) -> Budget reached notification
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "500.00",
            "description": "Coffee",
            "transaction_date": today,
        },
    )
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 2
    assert notifs[0]["type"] == "budget_reached"

    # 5. Add ₹500 -> total ₹10,500 (105%) -> Budget exceeded notification
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "500.00",
            "description": "Dessert",
            "transaction_date": today,
        },
    )
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 3
    assert notifs[0]["type"] == "budget_exceeded"
    assert "₹10,000" in notifs[0]["message"]
    assert "₹10,500" in notifs[0]["message"]

    # 6. Additional expense while still exceeded -> No duplicate exceeded notification
    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "200.00",
            "description": "Extra",
            "transaction_date": today,
        },
    )
    assert len(client.get("/api/notifications", headers=user_a_headers).json()) == 3


def test_category_budget_independent_and_rearms_on_edit_and_delete(
    client, user_a_headers
):
    """Category budgets trigger independently, recalculate on edit/delete, and re-arm when dropping below."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining")
    travel_id = _get_category_id(client, user_a_headers, "Transportation")
    today = date.today()
    month_start = today.replace(day=1).isoformat()

    # Create Food budget ₹5,000 (80% threshold) and Travel budget ₹2,000
    food_budget = client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "amount": "5000.00",
            "period": "monthly",
            "start_date": month_start,
            "alert_threshold": "80.00",
        },
    ).json()
    client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": travel_id,
            "amount": "2000.00",
            "period": "monthly",
            "start_date": month_start,
            "alert_threshold": "80.00",
        },
    )

    # Spend ₹4,800 on Food -> category_budget_warning (Travel unaffected)
    tx1 = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "4800.00",
            "description": "Big grocery order",
            "transaction_date": today.isoformat(),
        },
    ).json()
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 1
    assert notifs[0]["type"] == "category_budget_warning"
    assert notifs[0]["category_name"] == "Food & Dining"
    assert notifs[0]["budget_id"] == food_budget["id"]

    # Add ₹500 on Food -> ₹5,300 -> category_budget_exceeded
    tx2 = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "500.00",
            "description": "Swiggy lunch",
            "transaction_date": today.isoformat(),
        },
    ).json()
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 2
    assert notifs[0]["type"] == "category_budget_exceeded"
    assert "Food & Dining" in notifs[0]["message"]

    # Delete tx2 (₹500) -> spending drops back to ₹4,800 (96% < 100%)
    del_resp = client.delete(
        f"/api/transactions/{tx2['id']}", headers=user_a_headers
    )
    assert del_resp.status_code == 204

    # Re-add ₹500 on Food -> crosses 100% again -> new category_budget_exceeded triggered!
    tx3 = client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "500.00",
            "description": "Dinner",
            "transaction_date": today.isoformat(),
        },
    ).json()
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 3
    assert notifs[0]["type"] == "category_budget_exceeded"

    # Edit tx3 category from Food -> Transportation (₹500 on ₹2,000 = 25%, no alert)
    upd_cat = client.put(
        f"/api/transactions/{tx3['id']}",
        headers=user_a_headers,
        json={"category_id": travel_id},
    )
    assert upd_cat.status_code == 200

    # Edit tx1 amount from ₹4,800 -> ₹3,000 (drops Food below 80%), then edit back to ₹5,000 (re-triggers reached)
    client.put(
        f"/api/transactions/{tx1['id']}",
        headers=user_a_headers,
        json={"amount": "3000.00"},
    )
    client.put(
        f"/api/transactions/{tx1['id']}",
        headers=user_a_headers,
        json={"amount": "5000.00"},
    )
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 4
    assert notifs[0]["type"] == "category_budget_reached"

    # Modify Food budget amount downward to ₹4,000 -> ₹5,000 > ₹4,000 -> triggers exceeded
    upd_budget = client.put(
        f"/api/budgets/{food_budget['id']}",
        headers=user_a_headers,
        json={"amount": "4000.00"},
    )
    assert upd_budget.status_code == 200
    notifs = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs) == 5
    assert notifs[0]["type"] == "category_budget_exceeded"


def test_notification_settings_disable_and_user_isolation(
    client, user_a_headers, user_b_headers
):
    """Disabled notifications suppress alerts; User B never sees User A's alerts."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining")
    today = date.today().isoformat()

    # Disable notifications for User A
    client.put(
        "/api/notifications/preferences",
        headers=user_a_headers,
        json={
            "notifications_enabled": False,
            "monthly_budget_amount": "1000.00",
        },
    )

    client.post(
        "/api/transactions",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "type": "expense",
            "amount": "1500.00",
            "description": "Suppressed spend",
            "transaction_date": today,
        },
    )
    assert client.get("/api/notifications", headers=user_a_headers).json() == []

    # Re-enable notifications & trigger via a new category budget for User A
    client.put(
        "/api/notifications/preferences",
        headers=user_a_headers,
        json={"notifications_enabled": True},
    )
    month_start = date.today().replace(day=1).isoformat()
    client.post(
        "/api/budgets",
        headers=user_a_headers,
        json={
            "category_id": food_id,
            "amount": "1000.00",
            "period": "monthly",
            "start_date": month_start,
        },
    )

    notifs_a = client.get("/api/notifications", headers=user_a_headers).json()
    assert len(notifs_a) == 1
    notif_id = notifs_a[0]["id"]

    # User B has zero notifications and cannot read/mark/delete User A's notification
    assert client.get("/api/notifications", headers=user_b_headers).json() == []
    assert (
        client.patch(
            f"/api/notifications/{notif_id}/read", headers=user_b_headers
        ).status_code
        == 404
    )
    assert (
        client.delete(
            f"/api/notifications/{notif_id}", headers=user_b_headers
        ).status_code
        == 404
    )

    # User A can mark read and clear notifications
    read_resp = client.patch(
        f"/api/notifications/{notif_id}/read", headers=user_a_headers
    )
    assert read_resp.status_code == 200
    assert read_resp.json()["is_read"] is True

    clear_resp = client.delete("/api/notifications", headers=user_a_headers)
    assert clear_resp.status_code == 200
    assert client.get("/api/notifications", headers=user_a_headers).json() == []


def test_web_push_subscription_delivery_and_invalid_token_cleanup(
    client, user_a_headers
):
    """Test Web Push subscription registration, payload delivery, and 410 expired token deactivation."""
    food_id = _get_category_id(client, user_a_headers, "Food & Dining")
    today = date.today().isoformat()

    sub_resp = client.post(
        "/api/notifications/push/subscribe",
        headers=user_a_headers,
        json={
            "endpoint": "https://fcm.googleapis.com/fcm/send/test-device-1",
            "keys": {"p256dh": "test-p256dh-key", "auth": "test-auth-key"},
            "user_agent": "SpendWise-QA",
        },
    )
    assert sub_resp.status_code == 201

    client.put(
        "/api/notifications/preferences",
        headers=user_a_headers,
        json={"push_enabled": True, "monthly_budget_amount": "1000.00"},
    )

    # Simulate configured VAPID keys and verify webpush is invoked on budget exceeded
    with (
        patch("app.services.notification_service.settings.VAPID_PUBLIC_KEY", "pub"),
        patch("app.services.notification_service.settings.VAPID_PRIVATE_KEY", "priv"),
        patch("app.services.notification_service.webpush") as mock_webpush,
    ):
        client.post(
            "/api/transactions",
            headers=user_a_headers,
            json={
                "category_id": food_id,
                "type": "expense",
                "amount": "1200.00",
                "description": "Push trigger",
                "transaction_date": today,
            },
        )
        assert mock_webpush.call_count == 1
        sent_payload = json.loads(mock_webpush.call_args.kwargs["data"])
        assert "Monthly Budget Exceeded" in sent_payload["title"]
        assert sent_payload["url"] == "/budgets"

    # Simulate 410 Gone expired token during push test -> handled safely without crashing
    expired_response = MagicMock()
    expired_response.status_code = 410
    expired_exc = WebPushException("Subscription expired", response=expired_response)

    with (
        patch("app.services.notification_service.settings.VAPID_PUBLIC_KEY", "pub"),
        patch("app.services.notification_service.settings.VAPID_PRIVATE_KEY", "priv"),
        patch(
            "app.services.notification_service.webpush",
            side_effect=expired_exc,
        ),
    ):
        test_push_resp = client.post(
            "/api/notifications/push/test", headers=user_a_headers
        )
        assert test_push_resp.status_code == 200
        body = test_push_resp.json()
        assert body["deactivated"] == 1
        assert body["sent"] == 0
