"""Integration tests for GET /api/ml/anomalies spending anomaly detection."""

from fastapi.testclient import TestClient

from app.database import Base, get_db
from app.main import app
from tests.test_auth import override_get_db, test_engine


def _register_headers(client: TestClient, email: str) -> dict[str, str]:
    """Register a user and return Authorization Bearer headers."""
    resp = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "StrongPass123!",
            "full_name": "Anomaly Tester",
        },
    )
    assert resp.status_code == 201, resp.text
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def _category_id(client: TestClient, headers: dict[str, str], name: str) -> int:
    """Resolve a seeded expense category ID by name."""
    cats = client.get("/api/categories?type=expense", headers=headers).json()
    for cat in cats:
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} not found")


def test_anomalies_requires_authentication():
    """GET /api/ml/anomalies must return 401 when unauthenticated."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            resp = client.get("/api/ml/anomalies")
            assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_anomalies_cold_start_guard():
    """Users with fewer than 5 expense transactions receive has_enough_data=False and empty list."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            headers = _register_headers(client, "coldstart@example.com")
            food_id = _category_id(client, headers, "Food & Dining")

            for i in range(3):
                client.post(
                    "/api/transactions",
                    headers=headers,
                    json={
                        "category_id": food_id,
                        "type": "expense",
                        "amount": "250.00",
                        "description": f"Lunch {i}",
                        "transaction_date": "2026-12-05",
                    },
                )

            resp = client.get("/api/ml/anomalies", headers=headers)
            assert resp.status_code == 200, resp.text
            data = resp.json()
            assert data["has_enough_data"] is False
            assert data["anomaly_count"] == 0
            assert data["anomalies"] == []
            assert "5" in data["message"]
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_anomalies_detects_4500_spike_and_ignores_10_rupee_item():
    """Hybrid detector flags a ₹4,500 spike with explanation while ignoring ₹10 small spend."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            headers = _register_headers(client, "spikeuser@example.com")
            other_headers = _register_headers(client, "otheruser@example.com")
            food_id = _category_id(client, headers, "Food & Dining")
            travel_id = _category_id(client, headers, "Transportation")

            # Seed realistic baseline across >= 8 expenses so both IQR/Mean and IsolationForest run
            baseline = [
                (food_id, "220.00", "Swiggy lunch", "2026-12-01"),
                (food_id, "250.00", "Zomato dinner", "2026-12-02"),
                (food_id, "180.00", "Cafe coffee", "2026-12-03"),
                (food_id, "240.00", "Lunch thali", "2026-12-04"),
                (food_id, "210.00", "Evening snacks", "2026-12-05"),
                (travel_id, "150.00", "Metro recharge", "2026-12-06"),
                (travel_id, "190.00", "Auto ride", "2026-12-07"),
                (travel_id, "160.00", "Cab ride", "2026-12-08"),
                (food_id, "10.00", "Mint candy", "2026-12-09"),
                (food_id, "4500.00", "Fine dining banquet", "2026-12-10"),
            ]
            for cat_id, amt, desc, tx_date in baseline:
                r = client.post(
                    "/api/transactions",
                    headers=headers,
                    json={
                        "category_id": cat_id,
                        "type": "expense",
                        "amount": amt,
                        "description": desc,
                        "transaction_date": tx_date,
                    },
                )
                assert r.status_code == 201, r.text

            resp = client.get("/api/ml/anomalies?month=2026-12", headers=headers)
            assert resp.status_code == 200, resp.text
            data = resp.json()
            assert data["has_enough_data"] is True
            assert data["total_analyzed"] == 10
            assert data["anomaly_count"] >= 1

            flagged_amounts = [item["amount"] for item in data["anomalies"]]
            assert 4500.0 in flagged_amounts
            assert 10.0 not in flagged_amounts

            spike = next(item for item in data["anomalies"] if item["amount"] == 4500.0)
            assert spike["category_name"] == "Food & Dining"
            assert spike["severity"] == "high"
            assert 0.0 <= spike["anomaly_score"] <= 1.0
            assert "4,500" in spike["reason"]
            assert "Food & Dining" in spike["reason"]

            # Month with no expenses returns 0 analyzed and empty anomalies
            empty_month = client.get("/api/ml/anomalies?month=2026-01", headers=headers)
            assert empty_month.status_code == 200
            assert empty_month.json()["total_analyzed"] == 0
            assert empty_month.json()["anomalies"] == []

            # Another user's data remains strictly isolated
            other_resp = client.get("/api/ml/anomalies", headers=other_headers)
            assert other_resp.status_code == 200
            assert other_resp.json()["has_enough_data"] is False
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)
