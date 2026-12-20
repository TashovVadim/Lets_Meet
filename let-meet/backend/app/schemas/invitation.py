"""Invitation API schemas."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import InviteStatus


class InvitationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    meeting_id: int
    to_user_id: int
    status: InviteStatus
    created_at: datetime
    responded_at: datetime | None
