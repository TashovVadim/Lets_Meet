"""Place options and place votes models."""

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class PlaceOption(Base):
    __tablename__ = "place_options"

    id: Mapped[int] = mapped_column(primary_key=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    # e.g. "Кофе и десерты", "Прогулка", "Пицца и разговоры" (from mockups)
    category: Mapped[str | None] = mapped_column(String(60), default=None)
    photo_url: Mapped[str | None] = mapped_column(String(500), default=None)
    address: Mapped[str | None] = mapped_column(String(255), default=None)
    latitude: Mapped[float | None] = mapped_column(Float, default=None)
    longitude: Mapped[float | None] = mapped_column(Float, default=None)
    # Who proposed this place; NULL for options created together with the meeting
    proposed_by: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), default=None
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    meeting: Mapped["Meeting"] = relationship(  # noqa: F821
        back_populates="place_options", foreign_keys=[meeting_id]
    )
    votes: Mapped[list["PlaceVote"]] = relationship(
        back_populates="place_option", cascade="all, delete-orphan"
    )


class PlaceVote(Base):
    """One user's vote for a place option. One vote per user per option."""

    __tablename__ = "place_votes"
    __table_args__ = (
        UniqueConstraint("place_option_id", "user_id", name="uq_place_vote_user"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    place_option_id: Mapped[int] = mapped_column(
        ForeignKey("place_options.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    place_option: Mapped[PlaceOption] = relationship(back_populates="votes")
