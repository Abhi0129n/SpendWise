"""Pydantic schemas for category requests and responses."""

from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator

CategoryType = Literal["income", "expense"]


class CategoryCreate(BaseModel):
    """Request payload for creating a custom user category."""

    name: str = Field(..., min_length=1, max_length=100)
    type: CategoryType
    icon: Optional[str] = Field(default=None, max_length=50)
    color: Optional[str] = Field(default=None, max_length=20)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        """Trim category name and reject blank strings."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Category name cannot be empty")
        return cleaned

    @field_validator("icon", "color")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        """Trim optional metadata strings and convert blanks to None."""
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class CategoryResponse(BaseModel):
    """Serialized category representation."""

    id: int
    name: str
    type: CategoryType
    icon: Optional[str] = None
    color: Optional[str] = None
    is_default: bool

    model_config = ConfigDict(from_attributes=True)
