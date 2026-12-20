"""User model."""

from datetime import datetime

from sqlalchemy import DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Contact used for login: phone or email
    contact: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    # pbkdf2_sha256 hash (see app/core/security.py)
    hashed_password: Mapped[str] = mapped_column(String(255))
    # Avatar is a colored circle with the first letter of the name (per design);
    # a photo URL is optional.
    avatar_color: Mapped[str] = mapped_column(String(20), default="#4F5BED")
    avatar_url: Mapped[str | None] = mapped_column(String(500), default=None)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Relationships
    organized_meetings: Mapped[list["Meeting"]] = relationship(  # noqa: F821
        back_populates="organizer", foreign_keys="Meeting.organizer_id"  # noqa: F821
    )
    participations: Mapped[list["MeetingParticipant"]] = relationship(  # noqa: F821
        back_populates="user", foreign_keys="MeetingParticipant.user_id"  # noqa: F821
    )
