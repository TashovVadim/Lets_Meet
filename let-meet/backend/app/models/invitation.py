"""Invitation model."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import InviteStatus
from app.models.meeting import invite_status_enum


class Invitation(Base):
    """An invitation sent to a user for a meeting (share-link flow)."""

    __tablename__ = "invitations"
    __table_args__ = (
        UniqueConstraint("meeting_id", "to_user_id", name="uq_invitation_meeting_user"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), index=True
    )
    to_user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    status: Mapped[InviteStatus] = mapped_column(
        invite_status_enum, default=InviteStatus.pending
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    responded_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), default=None
    )

    meeting: Mapped["Meeting"] = relationship(  # noqa: F821
        back_populates="invitations"
    )
    to_user: Mapped["User"] = relationship()  # noqa: F821
