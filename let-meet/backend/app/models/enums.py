"""Shared enum values used across models and Pydantic schemas.

Stored as plain VARCHAR (native_enum=False) so that adding a new value
never requires a risky Postgres ENUM ALTER.
"""

import enum


class MeetingStatus(str, enum.Enum):
    """Lifecycle of a meeting."""

    voting = "voting"          # голосование за место/время идёт
    scheduled = "scheduled"    # место и время финализированы
    past = "past"              # встреча состоялась
    cancelled = "cancelled"    # встреча отменена


class ParticipantRole(str, enum.Enum):
    organizer = "organizer"
    member = "member"


class InviteStatus(str, enum.Enum):
    """Status of both participant rows and invitation records."""

    pending = "pending"
    accepted = "accepted"
    declined = "declined"
