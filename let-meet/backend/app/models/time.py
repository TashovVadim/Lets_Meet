"""Time options and time votes models."""

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class TimeOption(Base):
    """A proposed start datetime for a meeting.

    The mockup flow collects date + set of times per date; each marked
    (date, time) pair becomes one TimeOption row.
    """

    __tablename__ = "time_options"

    id: Mapped[int] = mapped_column(primary_key=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), index=True
    )
    start_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    proposed_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), default=None
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    meeting: Mapped["Meeting"] = relationship(  # noqa: F821
        back_populates="time_options", foreign_keys=[meeting_id]
    )
    votes: Mapped[list["TimeVote"]] = relationship(
        back_populates="time_option", cascade="all, delete-orphan"
    )


class TimeVote(Base):
    """One user's vote for a time option. One vote per user per option."""

    __tablename__ = "time_votes"
    __table_args__ = (
        UniqueConstraint("time_option_id", "user_id", name="uq_time_vote_user"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    time_option_id: Mapped[int] = mapped_column(
        ForeignKey("time_options.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    time_option: Mapped[TimeOption] = relationship(back_populates="votes")
