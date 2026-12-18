"""AI Expense Analyser chat API route powered by Groq tool calling."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.database import get_db
from app.models.user import User
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chat_service import generate_chat_reply

router = APIRouter(prefix="/api/chat", tags=["AI Chat"])


@router.post("", response_model=ChatResponse)
async def chat_with_spendwise_ai(
    payload: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatResponse:
    """Handle an authenticated AI Expense Analyser chat turn."""
    return await generate_chat_reply(
        db=db,
        user_id=current_user.id,
        message=payload.message,
        history=payload.history,
    )
