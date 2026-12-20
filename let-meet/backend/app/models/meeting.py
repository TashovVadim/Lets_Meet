"""Meeting and meeting_participants models."""

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum,
    ForeignKey,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.enums import InviteStatus, MeetingStatus, ParticipantRole

# Plain VARCHAR enums (no native PG enum) — easy to extend later
meeting_status_enum = Enum(
    MeetingStatus, native_enum=False, create_constraint=False, length=20
)
participant_role_enum = Enum(
    ParticipantRole, native_enum=False, create_constraint=False, length=20
)
invite_status_enum = Enum(
    InviteStatus, native_enum=False, create_constraint=False, length=20
)


class Meeting(Base):
    __tablename__ = "meetings"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text, default=None)
    status: Mapped[MeetingStatus] = mapped_column(
        meeting_status_enum, default=MeetingStatus.voting, index=True
    )
    organizer_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )

    # Finalized choice (set when status -> scheduled).
    # use_alter avoids the circular dependency meetings <-> place/time options.
    selected_place_id: Mapped[int | None] = mapped_column(
        ForeignKey("place_options.id", ondelete="SET NULL", use_alter=True), default=None
    )
    selected_time_id: Mapped[int | None] = mapped_column(
        ForeignKey("time_options.id", ondelete="SET NULL", use_alter=True), default=None
    )

    # "Друзья могут предлагать варианты" toggle from the create screen
    allow_suggestions: Mapped[bool] = mapped_column(Boolean, default=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Finalized choice relationships (explicit FKs disambiguate the
    # circular meetings <-> options joins).
    selected_place: Mapped["PlaceOption | None"] = relationship(  # noqa: F821
        foreign_keys=[selected_place_id], lazy="selectin"
    )
    selected_time: Mapped["TimeOption | None"] = relationship(  # noqa: F821
        foreign_keys=[selected_time_id], lazy="selectin"
    )

    # Relationships
    organizer: Mapped["User"] = relationship(  # noqa: F821
        back_populates="organized_meetings", foreign_keys=[organizer_id]
    )
    participants: Mapped[list["MeetingParticipant"]] = relationship(
        back_populates="meeting", cascade="all, delete-orphan"
    )
    place_options: Mapped[list["PlaceOption"]] = relationship(  # noqa: F821
        back_populates="meeting",
        cascade="all, delete-orphan",
        foreign_keys="PlaceOption.meeting_id",  # noqa: F821
    )
    time_options: Mapped[list["TimeOption"]] = relationship(  # noqa: F821
        back_populates="meeting",
        cascade="all, delete-orphan",
        foreign_keys="TimeOption.meeting_id",  # noqa: F821
    )
    invitations: Mapped[list["Invitation"]] = relationship(  # noqa: F821
        back_populates="meeting", cascade="all, delete-orphan"
    )


class MeetingParticipant(Base):
    __tablename__ = "meeting_participants"
    __table_args__ = (
        UniqueConstraint("meeting_id", "user_id", name="uq_participant_meeting_user"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    meeting_id: Mapped[int] = mapped_column(
        ForeignKey("meetings.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    role: Mapped[ParticipantRole] = mapped_column(
        participant_role_enum, default=ParticipantRole.member
    )
    invite_status: Mapped[InviteStatus] = mapped_column(
        invite_status_enum, default=InviteStatus.pending
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    meeting: Mapped[Meeting] = relationship(back_populates="participants")
    user: Mapped["User"] = relationship(  # noqa: F821
        back_populates="participations", foreign_keys=[user_id]
    )
