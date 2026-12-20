"""Meeting API schemas."""

from datetime import datetime

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import InviteStatus, MeetingStatus, ParticipantRole
from app.schemas.user import UserBrief


class PlaceOptionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    category: str | None
    photo_url: str | None
    address: str | None
    latitude: float | None
    longitude: float | None
    proposed_by: int | None
    vote_count: int = 0
    voted_by_me: bool = False


class TimeOptionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    start_at: datetime
    proposed_by: int | None
    vote_count: int = 0
    voted_by_me: bool = False


class MeetingParticipantRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user: UserBrief
    role: ParticipantRole
    invite_status: InviteStatus


class MeetingShort(BaseModel):
    """Compact card for the meetings list screen."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    status: MeetingStatus
    participants_count: int = 0
    votes_count: int = 0
    votes_total: int = 0
    selected_place_name: str | None = None
    selected_time: datetime | None = None
    participants: list[UserBrief] = []


class PlaceOptionIn(BaseModel):
    """Place option proposed at meeting creation."""

    name: str = Field(min_length=1, max_length=120)
    category: str | None = Field(default=None, max_length=60)
    address: str | None = Field(default=None, max_length=255)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class TimeOptionIn(BaseModel):
    """Time slot proposed at meeting creation (ISO datetime)."""

    start_at: datetime


class MeetingCreateIn(BaseModel):
    """Payload for POST /meetings."""

    title: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=2000)
    allow_suggestions: bool = True
    participant_ids: list[int] = []
    place_options: list[PlaceOptionIn] = []
    time_options: list[TimeOptionIn] = []


class RespondIn(BaseModel):
    """Answer to a meeting invitation."""

    response: Literal["accepted", "declined"]


class InviteIn(BaseModel):
    """Invite an existing user to a meeting (by id or by contact)."""

    user_id: int | None = None
    contact: str | None = Field(default=None, max_length=120)


class MeetingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str | None
    status: MeetingStatus
    organizer: UserBrief
    allow_suggestions: bool
    participants: list[MeetingParticipantRead] = []
    place_options: list[PlaceOptionRead] = []
    time_options: list[TimeOptionRead] = []
    selected_place_id: int | None
    selected_time_id: int | None
    created_at: datetime
    # How many participants already cast at least one vote (any option).
    votes_count: int = 0
    votes_total: int = 0
