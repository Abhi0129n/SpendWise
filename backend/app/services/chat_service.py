"""Groq AI Expense Analyser service with tool-calling integration."""

from __future__ import annotations

from datetime import date
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import json
import logging
import os
import re
from typing import Any, Optional

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.transaction import Transaction
from app.models.user import User
from app.schemas.chat import ChatHistoryMessage, ChatResponse
from app.services.analytics_service import get_dashboard_summary
from app.services.anomaly_service import detect_spending_anomalies
from app.services.category_service import (
    get_accessible_category,
    list_categories_for_user,
)
from app.services.ml_service import predict_category
from app.services.notification_service import evaluate_budget_alerts

logger = logging.getLogger(__name__)

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
PRIMARY_MODEL = "qwen/qwen3.8-27b"
FALLBACK_MODEL = "openai/gpt-oss-20b"
MAX_TOOL_ITERATIONS = 3
MONTH_PATTERN = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")

SYSTEM_PROMPT = (
    "You are SpendWise AI Expense Analyser, a concise, friendly personal finance "
    "assistant for Indian users. Always use Indian Rupees (₹) when referencing "
    "money. NEVER invent or guess numbers—always call the provided tools to read "
    "the user's real database summary, detect spending anomalies, test automatic "
    "categorisation, or log transactions. Keep responses clear, actionable, and "
    "concise, highlighting abnormal spending, top categories, and practical savings "
    "tips grounded solely in tool outputs.\n\n"
    "Transaction logging rules:\n"
    "- Recognize natural-language transaction logging requests such as 'Spent 250 on "
    "Swiggy lunch', 'I spent ₹120 on coffee', 'Received 50000 salary', 'Add 800 for "
    "petrol yesterday', or 'Log 1500 for groceries'.\n"
    "- When the user clearly asks to record a transaction, extract the amount, "
    "description, transaction_type ('expense' or 'income'), optional category, and "
    "transaction_date (YYYY-MM-DD, resolving relative dates like 'yesterday' using "
    "today's date) and immediately call the add_transaction tool. Do NOT merely "
    "explain how to add it manually.\n"
    "- Never claim a transaction was saved unless the add_transaction tool succeeds "
    "without an error. If essential information (such as amount or description) is "
    "missing or ambiguous, ask one short clarifying question.\n"
    "- After add_transaction succeeds, confirm clearly with the exact saved amount "
    "using ₹, description, category, transaction type, and date (and note if a "
    "budget alert was triggered)."
)

TOOL_DEFINITIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "get_spending_anomalies",
            "description": (
                "Detect unusual expense spikes for the user using statistical IQR/mean "
                "analysis and Isolation Forest ML."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": "string",
                        "description": "Optional target month formatted as YYYY-MM.",
                    }
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "categorize_transaction",
            "description": (
                "Predict the SpendWise category, transaction type (expense or income), "
                "and confidence score for a transaction description."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "description": {
                        "type": "string",
                        "description": "Transaction description, e.g. 'Zomato biryani order'.",
                    },
                    "transaction_type": {
                        "type": "string",
                        "enum": ["expense", "income"],
                        "description": "Optional transaction type hint ('expense' or 'income').",
                    },
                },
                "required": ["description"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_monthly_summary",
            "description": (
                "Fetch the user's exact monthly total income, total expense, net balance, "
                "and top spending categories from PostgreSQL."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "month": {
                        "type": "string",
                        "description": "Optional month formatted as YYYY-MM (defaults to current month).",
                    }
                },
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "add_transaction",
            "description": (
                "Record a new expense or income transaction in the authenticated user's "
                "SpendWise ledger, auto-predicting the category if omitted or invalid, "
                "and checking budget alert thresholds."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "amount": {
                        "type": "number",
                        "description": "Positive transaction amount (must be greater than 0).",
                    },
                    "description": {
                        "type": "string",
                        "description": "Transaction description, e.g. 'Swiggy lunch' or 'Monthly salary'.",
                    },
                    "transaction_type": {
                        "type": "string",
                        "enum": ["expense", "income"],
                        "description": "Transaction type ('expense' or 'income'). Defaults to 'expense'.",
                    },
                    "category": {
                        "type": "string",
                        "description": "Optional category name. If omitted or invalid, predicted automatically.",
                    },
                    "transaction_date": {
                        "type": "string",
                        "description": "Optional transaction date formatted as YYYY-MM-DD (defaults to today).",
                    },
                },
                "required": ["amount", "description"],
            },
        },
    },
]


def _sanitize_month(month: Optional[str]) -> Optional[str]:
    """Return a valid YYYY-MM string or None if invalid/blank."""
    if not month or not isinstance(month, str):
        return None
    cleaned = month.strip()
    return cleaned if MONTH_PATTERN.match(cleaned) else None


def _strip_reasoning_tags(text: str) -> str:
    """Remove any <think>...</think> reasoning blocks emitted by reasoning models."""
    cleaned = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL).strip()
    return cleaned or text.strip()


def _execute_add_transaction(
    db: Session,
    user_id: int,
    args: dict[str, Any],
) -> dict[str, Any]:
    """Validate inputs, resolve a user-scoped category, save the transaction, and evaluate alerts."""
    raw_amount = args.get("amount")
    if raw_amount is None or isinstance(raw_amount, bool):
        return {"error": "Amount must be greater than zero."}
    try:
        amount_dec = Decimal(str(raw_amount)).quantize(
            Decimal("0.01"), rounding=ROUND_HALF_UP
        )
    except (InvalidOperation, ValueError):
        return {"error": "Amount must be a valid positive number."}
    if not amount_dec.is_finite() or amount_dec <= Decimal("0"):
        return {"error": "Amount must be greater than zero."}

    description = str(args.get("description") or "").strip()
    if not description:
        return {"error": "Description cannot be empty."}
    description = description[:255]

    raw_type = args.get("transaction_type")
    if raw_type is None or str(raw_type).strip() == "":
        tx_type = "expense"
    else:
        normalized_type = str(raw_type).strip().lower()
        if normalized_type not in ("expense", "income"):
            return {"error": "transaction_type must be 'expense' or 'income'."}
        tx_type = normalized_type

    raw_date = args.get("transaction_date")
    if raw_date is None or str(raw_date).strip() == "":
        tx_date = date.today()
    else:
        try:
            tx_date = date.fromisoformat(str(raw_date).strip())
        except ValueError:
            return {"error": "transaction_date must be formatted as YYYY-MM-DD."}

    accessible_categories = list_categories_for_user(
        db, user_id=user_id, category_type=tx_type
    )
    by_lower_name = {
        cat.name.strip().lower(): cat for cat in accessible_categories
    }

    requested_category = str(args.get("category") or "").strip()
    selected_category = (
        by_lower_name.get(requested_category.lower()) if requested_category else None
    )

    if selected_category is None:
        prediction = predict_category(
            description=description, transaction_type=tx_type
        )
        predicted_key = str(prediction.predicted_category or "").strip().lower()
        selected_category = by_lower_name.get(predicted_key)

    if selected_category is None:
        fallback_name = "other expense" if tx_type == "expense" else "other income"
        selected_category = by_lower_name.get(fallback_name) or (
            accessible_categories[0] if accessible_categories else None
        )

    if selected_category is not None:
        selected_category = get_accessible_category(
            db,
            category_id=selected_category.id,
            user_id=user_id,
            expected_type=tx_type,
        )

    user = db.query(User).filter(User.id == user_id).first()
    currency = (user.currency or "INR").upper() if user else "INR"

    transaction = Transaction(
        user_id=user_id,
        category_id=selected_category.id if selected_category else None,
        type=tx_type,
        amount=amount_dec,
        currency=currency,
        description=description,
        notes=None,
        transaction_date=tx_date,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    alerts = (
        evaluate_budget_alerts(db, user_id, target_dates=[transaction.transaction_date])
        if tx_type == "expense"
        else []
    )

    return {
        "id": transaction.id,
        "amount": float(transaction.amount),
        "description": transaction.description,
        "category": (
            selected_category.name
            if selected_category is not None
            else ("Other Expense" if tx_type == "expense" else "Other Income")
        ),
        "transaction_type": transaction.type,
        "transaction_date": transaction.transaction_date.isoformat(),
        "budget_alert_triggered": bool(alerts),
    }


def _execute_tool(
    tool_name: str,
    raw_arguments: str,
    *,
    db: Session,
    user_id: int,
) -> dict[str, Any]:
    """Execute one of the 4 backend tools against the authenticated user's scope."""
    try:
        args = json.loads(raw_arguments) if raw_arguments else {}
        if not isinstance(args, dict):
            args = {}
    except json.JSONDecodeError:
        args = {}

    if tool_name == "get_spending_anomalies":
        month = _sanitize_month(args.get("month"))
        result = detect_spending_anomalies(db, user_id, month=month)
        return result.model_dump(mode="json")

    if tool_name == "categorize_transaction":
        description = str(args.get("description") or "").strip()
        if not description:
            return {"error": "A non-empty description is required for categorization."}
        tx_type = args.get("transaction_type")
        if tx_type not in ("expense", "income"):
            tx_type = None
        result = predict_category(description=description, transaction_type=tx_type)
        return result.model_dump(mode="json")

    if tool_name == "get_monthly_summary":
        month = _sanitize_month(args.get("month")) or date.today().strftime("%Y-%m")
        summary = get_dashboard_summary(db, user_id, month=month)
        return {
            "month": summary.month,
            "total_income": float(summary.total_income),
            "total_expense": float(summary.total_expense),
            "net_balance": float(summary.net_savings),
            "top_categories": [
                {
                    "category": item.category_name,
                    "total": float(item.total),
                    "percentage": float(item.percentage),
                }
                for item in summary.category_breakdown[:5]
            ],
            "recent_transaction_count": len(summary.recent_transactions),
        }

    if tool_name == "add_transaction":
        return _execute_add_transaction(db=db, user_id=user_id, args=args)

    return {"error": f"Unknown tool '{tool_name}'"}


async def _call_groq_with_fallback(
    client: httpx.AsyncClient,
    api_key: str,
    messages: list[dict[str, Any]],
    *,
    include_tools: bool = True,
    models: tuple[str, ...] = (PRIMARY_MODEL, FALLBACK_MODEL),
) -> tuple[dict[str, Any], str]:
    """Call Groq Chat Completions API, falling back on 429 rate-limit responses."""
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }

    last_error: Optional[Exception] = None
    for model_name in models:
        payload: dict[str, Any] = {
            "model": model_name,
            "messages": messages,
            "temperature": 0.2,
            "max_tokens": 800,
        }
        if include_tools:
            payload["tools"] = TOOL_DEFINITIONS
            payload["tool_choice"] = "auto"

        response = await client.post(GROQ_API_URL, headers=headers, json=payload)

        if response.status_code == 429:
            logger.warning(
                "Groq model %s hit 429 rate limit; falling back if available.",
                model_name,
            )
            last_error = httpx.HTTPStatusError(
                "Groq rate limit exceeded",
                request=response.request,
                response=response,
            )
            continue

        response.raise_for_status()
        return response.json(), model_name

    if last_error is not None:
        raise last_error
    raise RuntimeError("No Groq models succeeded.")


async def generate_chat_reply(
    db: Session,
    user_id: int,
    message: str,
    history: Optional[list[ChatHistoryMessage]] = None,
) -> ChatResponse:
    """Run the Groq tool-calling loop and return a grounded natural-language reply."""
    api_key = (os.getenv("GROQ_API_KEY") or settings.GROQ_API_KEY or "").strip()
    if not api_key:
        return ChatResponse(
            reply=(
                "SpendWise AI is not configured yet because GROQ_API_KEY is missing. "
                "Please set GROQ_API_KEY in your backend environment variables and try again."
            ),
            tools_used=[],
            model_used="none",
        )

    current_month = date.today().strftime("%Y-%m")
    messages: list[dict[str, Any]] = [
        {
            "role": "system",
            "content": f"{SYSTEM_PROMPT}\nToday's date is {date.today().isoformat()} (current month: {current_month}).",
        }
    ]
    for item in history or []:
        messages.append({"role": item.role, "content": item.content})
    messages.append({"role": "user", "content": message})

    tools_used: list[str] = []
    model_used = PRIMARY_MODEL
    active_models: tuple[str, ...] = (PRIMARY_MODEL, FALLBACK_MODEL)

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            for _ in range(MAX_TOOL_ITERATIONS):
                data, model_used = await _call_groq_with_fallback(
                    client,
                    api_key,
                    messages,
                    include_tools=True,
                    models=active_models,
                )
                if model_used == FALLBACK_MODEL:
                    active_models = (FALLBACK_MODEL,)
                choices = data.get("choices") or []
                if not choices:
                    break

                assistant_msg = choices[0].get("message") or {}
                tool_calls = assistant_msg.get("tool_calls") or []

                if not tool_calls:
                    raw_content = str(assistant_msg.get("content") or "").strip()
                    reply = _strip_reasoning_tags(raw_content) or (
                        "I checked your request, but could not generate a response."
                    )
                    return ChatResponse(
                        reply=reply,
                        tools_used=tools_used,
                        model_used=model_used,
                    )

                messages.append(
                    {
                        "role": "assistant",
                        "content": assistant_msg.get("content") or "",
                        "tool_calls": tool_calls,
                    }
                )

                for call in tool_calls:
                    fn_info = call.get("function") or {}
                    tool_name = str(fn_info.get("name") or "")
                    raw_args = str(fn_info.get("arguments") or "{}")

                    tool_result = _execute_tool(
                        tool_name,
                        raw_args,
                        db=db,
                        user_id=user_id,
                    )
                    if (
                        tool_name
                        and tool_name not in tools_used
                        and not (tool_name == "add_transaction" and "error" in tool_result)
                    ):
                        tools_used.append(tool_name)

                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": str(call.get("id") or f"call_{tool_name}"),
                            "name": tool_name,
                            "content": json.dumps(tool_result),
                        }
                    )

            # Final synthesis pass without tools if iteration limit reached after tool calls
            final_data, model_used = await _call_groq_with_fallback(
                client,
                api_key,
                messages,
                include_tools=False,
                models=active_models,
            )
            final_choices = final_data.get("choices") or []
            final_msg = final_choices[0].get("message") if final_choices else {}
            final_reply = _strip_reasoning_tags(str(final_msg.get("content") or ""))
            return ChatResponse(
                reply=final_reply
                or "I gathered your financial insights, please try asking a more specific question.",
                tools_used=tools_used,
                model_used=model_used,
            )

    except httpx.HTTPStatusError as exc:
        logger.warning("Groq API HTTP error (%s): %s", exc.response.status_code, exc)
        return ChatResponse(
            reply=(
                "SpendWise AI is temporarily busy or unavailable right now. "
                "Please wait a moment and try again."
            ),
            tools_used=tools_used,
            model_used=model_used,
        )
    except httpx.RequestError as exc:
        logger.warning("Groq API network error: %s", exc)
        return ChatResponse(
            reply=(
                "Could not reach the SpendWise AI service right now. "
                "Please check your internet connection and try again."
            ),
            tools_used=tools_used,
            model_used=model_used,
        )
