"""Auth (JWT) API schemas."""

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.user import UserRead


class RegisterIn(BaseModel):
    contact: str = Field(min_length=3, max_length=120, description="Email или телефон")
    name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=6, max_length=128)
    avatar_color: str = Field(default="#4F5BED", max_length=20)


class LoginIn(BaseModel):
    contact: str = Field(min_length=3, max_length=120)
    password: str = Field(min_length=6, max_length=128)


class RefreshIn(BaseModel):
    refresh_token: str


class TokenOut(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserRead


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    contact: str
    name: str
    avatar_color: str
    avatar_url: str | None = None
