"""Integration tests for POST /api/chat Groq tool-calling assistant."""

import json
from fastapi.testclient import TestClient
import httpx

from app.database import Base, get_db
from app.main import app
from app.services import chat_service
from tests.test_auth import override_get_db, test_engine


def _register_headers(client: TestClient, email: str) -> dict[str, str]:
    """Register a user and return Authorization Bearer headers."""
    resp = client.post(
        "/api/auth/register",
        json={
            "email": email,
            "password": "StrongPass123!",
            "full_name": "Chat Tester",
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


def test_chat_requires_authentication():
    """POST /api/chat must return 401 without JWT authentication."""
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            resp = client.post("/api/chat", json={"message": "Summarize my spending"})
            assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_chat_graceful_message_when_groq_key_missing(monkeypatch):
    """Missing GROQ_API_KEY must return a friendly configuration message without 500."""
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    monkeypatch.setattr(chat_service.settings, "GROQ_API_KEY", "")

    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            headers = _register_headers(client, "nokey@example.com")
            resp = client.post(
                "/api/chat",
                headers=headers,
                json={"message": "What abnormal spending did I do?"},
            )
            assert resp.status_code == 200
            data = resp.json()
            assert "GROQ_API_KEY" in data["reply"]
            assert data["tools_used"] == []
            assert data["model_used"] == "none"
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)


def test_chat_executes_anomalies_and_categorize_tools_with_429_fallback(monkeypatch):
    """Mocked Groq tool-calling loop executes real tools and falls back on 429 rate limits."""
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-key")

    captured_tool_messages: list[dict] = []
    call_counter = {"count": 0}

    class FakeAsyncClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, exc_type, exc, tb):
            return False

        async def post(self, url, headers=None, json=None):
            call_counter["count"] += 1
            model = json["model"]
            request = httpx.Request("POST", url)

            # Call 1: Simulate 429 rate-limit on primary model -> automatic fallback
            if call_counter["count"] == 1:
                assert model == chat_service.PRIMARY_MODEL
                return httpx.Response(429, json={"error": {"message": "Rate limit"}}, request=request)

            # Call 2: Fallback model requests get_spending_anomalies & categorize_transaction tools
            if call_counter["count"] == 2:
                assert model == chat_service.FALLBACK_MODEL
                return httpx.Response(
                    200,
                    json={
                        "choices": [
                            {
                                "message": {
                                    "role": "assistant",
                                    "content": "",
                                    "tool_calls": [
                                        {
                                            "id": "call_anom_1",
                                            "type": "function",
                                            "function": {
                                                "name": "get_spending_anomalies",
                                                "arguments": '{"month": "2026-12"}',
                                            },
                                        },
                                        {
                                            "id": "call_cat_2",
                                            "type": "function",
                                            "function": {
                                                "name": "categorize_transaction",
                                                "arguments": '{"description": "Zomato biryani order"}',
                                            },
                                        },
                                    ],
                                }
                            }
                        ]
                    },
                    request=request,
                )

            # Call 3: Verify real tool results were sent back to Groq and return final answer
            for msg in json["messages"]:
                if msg.get("role") == "tool":
                    captured_tool_messages.append(msg)

            return httpx.Response(
                200,
                json={
                    "choices": [
                        {
                            "message": {
                                "role": "assistant",
                                "content": (
                                    "<think>Internal check</think>"
                                    "I found a ₹4,500 spike in Food & Dining, and 'Zomato biryani order' "
                                    "belongs to Food & Dining."
                                ),
                            }
                        }
                    ]
                },
                request=request,
            )

    monkeypatch.setattr(chat_service.httpx, "AsyncClient", FakeAsyncClient)

    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as client:
            headers = _register_headers(client, "chattool@example.com")
            food_id = _category_id(client, headers, "Food & Dining")

            # Seed 6 expenses including a ₹4,500 spike so get_spending_anomalies detects it
            for amt, desc, dt in [
                ("200.00", "Lunch 1", "2026-12-01"),
                ("220.00", "Lunch 2", "2026-12-02"),
                ("250.00", "Lunch 3", "2026-12-03"),
                ("210.00", "Lunch 4", "2026-12-04"),
                ("230.00", "Lunch 5", "2026-12-05"),
                ("4500.00", "Banquet dinner", "2026-12-10"),
            ]:
                client.post(
                    "/api/transactions",
                    headers=headers,
                    json={
                        "category_id": food_id,
                        "type": "expense",
                        "amount": amt,
                        "description": desc,
                        "transaction_date": dt,
                    },
                )

            resp = client.post(
                "/api/chat",
                headers=headers,
                json={
                    "message": "Check abnormal spending in Dec 2026 and categorize Zomato biryani order",
                    "history": [{"role": "user", "content": "Hi"}],
                },
            )
            assert resp.status_code == 200, resp.text
            data = resp.json()

            assert data["tools_used"] == [
                "get_spending_anomalies",
                "categorize_transaction",
            ]
            assert data["model_used"] == chat_service.FALLBACK_MODEL
            assert "<think>" not in data["reply"]
            assert "4,500" in data["reply"]

            # Inspect actual JSON payloads returned by backend tools
            by_name = {m["name"]: json.loads(m["content"]) for m in captured_tool_messages}
            assert by_name["get_spending_anomalies"]["anomaly_count"] >= 1
            assert by_name["get_spending_anomalies"]["anomalies"][0]["amount"] == 4500.0
            assert by_name["categorize_transaction"]["predicted_category"] == "Food & Dining"
            assert by_name["categorize_transaction"]["predicted_type"] == "expense"
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)
