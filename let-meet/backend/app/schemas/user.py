"""User API schemas."""

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    contact: str
    name: str
    avatar_color: str
    avatar_url: str | None = None
    created_at: datetime


class UserBrief(BaseModel):
    """Compact user representation for lists (participants, voters)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    avatar_color: str
    avatar_url: str | None = None


class ProfileUpdateIn(BaseModel):
    """Payload for PATCH /users/me — partial profile update."""

    name: str | None = Field(default=None, min_length=1, max_length=80)
    avatar_color: str | None = None

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return value
        stripped = value.strip()
        if not stripped:
            raise ValueError("Имя не может быть пустым")
        return stripped

    @field_validator("avatar_color")
    @classmethod
    def validate_color(cls, value: str | None) -> str | None:
        if value is None:
            return value
        if not re.fullmatch(r"#[0-9a-fA-F]{6}", value):
            raise ValueError("Цвет должен быть в формате #RRGGBB")
        return value
