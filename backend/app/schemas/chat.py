"""Pydantic schemas for the SpendWise AI Expense Analyser chat endpoint."""

from typing import Literal
from pydantic import BaseModel, Field, field_validator


class ChatHistoryMessage(BaseModel):
    """Single prior message in the conversation history."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatRequest(BaseModel):
    """Request payload for POST /api/chat."""

    message: str = Field(..., min_length=1, max_length=2000)
    history: list[ChatHistoryMessage] = Field(default_factory=list, max_length=20)

    @field_validator("message")
    @classmethod
    def validate_message(cls, value: str) -> str:
        """Trim chat prompt and reject blank messages."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty")
        return cleaned


class ChatResponse(BaseModel):
    """Response payload returned by POST /api/chat."""

    reply: str
    tools_used: list[str] = Field(default_factory=list)
    model_used: str
