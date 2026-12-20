"""Users API: search for inviting participants + profile management."""

from fastapi import APIRouter, Query
from sqlalchemy import select

from app.api.deps import CurrentUser, DbSession
from app.models.user import User
from app.schemas.user import ProfileUpdateIn, UserBrief, UserRead

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=list[UserBrief])
async def search_users(
    db: DbSession,
    user: CurrentUser,
    q: str = Query(default="", max_length=80, description="Подстрока имени или контакта"),
) -> list[UserBrief]:
    """Find users by name/contact substring (excluding the current user)."""
    stmt = select(User).where(User.id != user.id).order_by(User.name).limit(20)
    if q.strip():
        pattern = f"%{q.strip()}%"
        stmt = (
            select(User)
            .where(
                User.id != user.id,
                (User.name.ilike(pattern)) | (User.contact.ilike(pattern)),
            )
            .order_by(User.name)
            .limit(20)
        )
    users = (await db.execute(stmt)).scalars().all()
    return [UserBrief.model_validate(u) for u in users]


@router.patch("/me", response_model=UserRead)
async def update_me(
    payload: ProfileUpdateIn,
    db: DbSession,
    current_user: CurrentUser,
) -> User:
    """Update the current user's profile (name, avatar color)."""
    if payload.name is not None:
        current_user.name = payload.name
    if payload.avatar_color is not None:
        current_user.avatar_color = payload.avatar_color

    db.add(current_user)
    await db.commit()
    await db.refresh(current_user)
    return current_user
