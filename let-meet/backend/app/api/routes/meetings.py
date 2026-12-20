"""Meetings API: list, create, detail, place voting."""

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.api.deps import CurrentUser, DbSession
from app.models.enums import InviteStatus, MeetingStatus, ParticipantRole
from app.models.meeting import Meeting, MeetingParticipant
from app.models.place import PlaceOption, PlaceVote
from app.models.time import TimeOption, TimeVote
from app.models.user import User
from app.schemas.meeting import (
    InviteIn,
    MeetingCreateIn,
    MeetingRead,
    MeetingShort,
    PlaceOptionIn,
    RespondIn,
    TimeOptionIn,
    PlaceOptionRead,
)
from app.schemas.user import UserBrief

router = APIRouter(prefix="/meetings", tags=["meetings"])

# Which statuses belong to which list tab.
SCOPE_STATUSES: dict[str, list[MeetingStatus]] = {
    "upcoming": [MeetingStatus.voting, MeetingStatus.scheduled],
    "past": [MeetingStatus.past, MeetingStatus.cancelled],
}


async def load_meeting_detail(db, meeting_id: int) -> Meeting | None:
    """Fetch one meeting with all collections eagerly loaded."""
    stmt = (
        select(Meeting)
        .where(Meeting.id == meeting_id)
        .options(
            selectinload(Meeting.organizer),
            selectinload(Meeting.participants).selectinload(MeetingParticipant.user),
            selectinload(Meeting.place_options).selectinload(PlaceOption.votes),
            selectinload(Meeting.time_options).selectinload(TimeOption.votes),
            selectinload(Meeting.selected_place),
            selectinload(Meeting.selected_time),
        )
    )
    return (await db.execute(stmt)).scalar_one_or_none()


@router.post("", response_model=MeetingRead, status_code=status.HTTP_201_CREATED)
async def create_meeting(
    payload: MeetingCreateIn,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Create a meeting and start the voting.

    The organizer is added as a participant automatically; invited users
    get member participants (pending invitations). Initial place/time
    options are attributed to the organizer.
    """
    # Validate participants
    unique_ids = list(dict.fromkeys(payload.participant_ids))
    if unique_ids:
        found = (
            await db.execute(select(User.id).where(User.id.in_(unique_ids)))
        ).scalars().all()
        missing = set(unique_ids) - set(found)
        if missing:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Пользователи не найдены: {sorted(missing)}",
            )

    meeting = Meeting(
        title=payload.title.strip(),
        description=payload.description,
        status=MeetingStatus.voting,
        organizer_id=user.id,
        allow_suggestions=payload.allow_suggestions,
    )
    db.add(meeting)
    await db.flush()

    db.add(
        MeetingParticipant(
            meeting_id=meeting.id,
            user_id=user.id,
            role=ParticipantRole.organizer,
            invite_status=InviteStatus.accepted,
        )
    )
    for uid in unique_ids:
        if uid == user.id:
            continue
        db.add(
            MeetingParticipant(
                meeting_id=meeting.id,
                user_id=uid,
                role=ParticipantRole.member,
                invite_status=InviteStatus.pending,
            )
        )

    for option in payload.place_options:
        db.add(
            PlaceOption(
                meeting_id=meeting.id,
                name=option.name.strip(),
                category=option.category,
                address=option.address,
                latitude=option.latitude,
                longitude=option.longitude,
                proposed_by=user.id,
            )
        )
    for option in payload.time_options:
        db.add(
            TimeOption(
                meeting_id=meeting.id,
                start_at=option.start_at,
                proposed_by=user.id,
            )
        )

    await db.commit()

    loaded = await load_meeting_detail(db, meeting.id)
    assert loaded is not None
    return build_meeting_read(loaded, user)


async def get_membership(db, meeting_id: int, user_id: int) -> MeetingParticipant:
    """Return the participant row or 404 if the user is not in the meeting."""
    membership = (
        await db.execute(
            select(MeetingParticipant).where(
                MeetingParticipant.meeting_id == meeting_id,
                MeetingParticipant.user_id == user_id,
            )
        )
    ).scalar_one_or_none()
    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Встреча не найдена",
        )
    return membership


def build_meeting_read(meeting: Meeting, user: User) -> MeetingRead:
    """Serialize a fully-loaded meeting (see load_meeting_detail)."""
    place_options = [
        PlaceOptionRead(
            id=o.id,
            name=o.name,
            category=o.category,
            photo_url=o.photo_url,
            address=o.address,
            latitude=o.latitude,
            longitude=o.longitude,
            proposed_by=o.proposed_by,
            vote_count=len(o.votes),
            voted_by_me=any(v.user_id == user.id for v in o.votes),
        )
        for o in sorted(meeting.place_options, key=lambda x: x.created_at)
    ]
    time_options = [
        {
            "id": o.id,
            "start_at": o.start_at,
            "proposed_by": o.proposed_by,
            "vote_count": len(o.votes),
            "voted_by_me": any(v.user_id == user.id for v in o.votes),
        }
        for o in sorted(meeting.time_options, key=lambda x: x.created_at)
    ]
    # В подсчёт голосов идут только те, кто принял приглашение
    # (организатор всегда accepted); declined/pending не считаются.
    active = [p for p in meeting.participants if p.invite_status == InviteStatus.accepted]
    active_ids = {p.user_id for p in active}
    voted_ids = {v.user_id for o in meeting.place_options for v in o.votes} | {
        v.user_id for o in meeting.time_options for v in o.votes
    }
    return MeetingRead(
        id=meeting.id,
        title=meeting.title,
        description=meeting.description,
        status=meeting.status,
        organizer=UserBrief.model_validate(meeting.organizer),
        allow_suggestions=meeting.allow_suggestions,
        participants=[
            {
                "id": p.id,
                "user": UserBrief.model_validate(p.user),
                "role": p.role,
                "invite_status": p.invite_status,
            }
            for p in meeting.participants
        ],
        place_options=place_options,
        time_options=time_options,
        selected_place_id=meeting.selected_place_id,
        selected_time_id=meeting.selected_time_id,
        created_at=meeting.created_at,
        votes_count=len(voted_ids & active_ids),
        votes_total=len(active),
    )


def _accepted_or_forbidden(membership: MeetingParticipant) -> None:
    """Voting is only allowed for those who accepted the invitation."""
    if membership.invite_status != InviteStatus.accepted:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Сначала прими приглашение",
        )


def build_meeting_short(meeting: Meeting) -> MeetingShort:
    """Serialize a fully-loaded meeting for list-like screens."""
    active = [p for p in meeting.participants if p.invite_status == InviteStatus.accepted]
    active_ids = {p.user_id for p in active}
    voted_ids = {v.user_id for o in meeting.place_options for v in o.votes} | {
        v.user_id for o in meeting.time_options for v in o.votes
    }
    return MeetingShort(
        id=meeting.id,
        title=meeting.title,
        status=meeting.status,
        participants_count=len(active),
        votes_count=len(voted_ids & active_ids),
        votes_total=len(active),
        selected_place_name=(
            meeting.selected_place.name if meeting.selected_place else None
        ),
        selected_time=meeting.selected_time.start_at if meeting.selected_time else None,
        participants=[UserBrief.model_validate(p.user) for p in active],
    )


@router.get("/invitations", response_model=list[MeetingShort])
async def list_invitations(
    db: DbSession,
    user: CurrentUser,
) -> list[MeetingShort]:
    """Meetings the current user was invited to and has not answered yet."""
    stmt = (
        select(Meeting)
        .join(MeetingParticipant, MeetingParticipant.meeting_id == Meeting.id)
        .where(
            MeetingParticipant.user_id == user.id,
            MeetingParticipant.invite_status == InviteStatus.pending,
            Meeting.status == MeetingStatus.voting,
        )
        .options(
            selectinload(Meeting.organizer),
            selectinload(Meeting.participants).selectinload(MeetingParticipant.user),
            selectinload(Meeting.place_options).selectinload(PlaceOption.votes),
            selectinload(Meeting.time_options).selectinload(TimeOption.votes),
            selectinload(Meeting.selected_place),
            selectinload(Meeting.selected_time),
        )
        .order_by(Meeting.created_at.desc())
    )
    meetings = (await db.execute(stmt)).scalars().unique().all()
    return [build_meeting_short(meeting) for meeting in meetings]


@router.post("/{meeting_id}/respond", response_model=MeetingRead)
async def respond_to_invitation(
    meeting_id: int,
    payload: RespondIn,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Accept or decline a pending invitation."""
    membership = await get_membership(db, meeting_id, user.id)
    if membership.role == ParticipantRole.organizer:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Организатор не отвечает на приглашение",
        )
    if membership.invite_status != InviteStatus.pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Ответ на это приглашение уже дан",
        )

    membership.invite_status = (
        InviteStatus.accepted if payload.response == "accepted" else InviteStatus.declined
    )
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    return build_meeting_read(meeting, user)


@router.post("/{meeting_id}/invite", response_model=MeetingRead, status_code=status.HTTP_201_CREATED)
async def invite_user(
    meeting_id: int,
    payload: InviteIn,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Organizer invites one more user to an existing meeting.

    The invitee is looked up by id or by contact (email/phone) and gets a
    pending participant row. Allowed while the meeting is still voting.
    """
    membership = await get_membership(db, meeting_id, user.id)
    if membership.role != ParticipantRole.organizer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только организатор может приглашать участников",
        )
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    if meeting.status != MeetingStatus.voting:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Приглашать можно только пока идёт голосование",
        )

    # Resolve the invitee
    invitee: User | None = None
    if payload.user_id is not None:
        invitee = await db.get(User, payload.user_id)
    elif payload.contact and payload.contact.strip():
        invitee = (
            await db.execute(
                select(User).where(User.contact == payload.contact.strip().lower())
            )
        ).scalar_one_or_none()
    else:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Укажите user_id или contact",
        )
    if invitee is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Пользователь не найден",
        )
    if any(p.user_id == invitee.id for p in meeting.participants):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Пользователь уже приглашён",
        )

    db.add(
        MeetingParticipant(
            meeting_id=meeting_id,
            user_id=invitee.id,
            role=ParticipantRole.member,
            invite_status=InviteStatus.pending,
        )
    )
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.delete("/{meeting_id}/invite/{invitee_id}", response_model=MeetingRead)
async def cancel_invitation(
    meeting_id: int,
    invitee_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Organizer cancels a pending invitation (removes the participant)."""
    membership = await get_membership(db, meeting_id, user.id)
    if membership.role != ParticipantRole.organizer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только организатор может отменять приглашения",
        )
    target = (
        await db.execute(
            select(MeetingParticipant).where(
                MeetingParticipant.meeting_id == meeting_id,
                MeetingParticipant.user_id == invitee_id,
            )
        )
    ).scalar_one_or_none()
    if target is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Приглашение не найдено",
        )
    if target.invite_status != InviteStatus.pending:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Отменить можно только приглашение без ответа",
        )

    await db.delete(target)
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.get("/{meeting_id}", response_model=MeetingRead)
async def get_meeting(
    meeting_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Full meeting card. Only participants can see the meeting."""
    await get_membership(db, meeting_id, user.id)
    meeting = await load_meeting_detail(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    return build_meeting_read(meeting, user)


async def load_place_option_with_votes(db, option_id: int) -> PlaceOption | None:
    stmt = (
        select(PlaceOption)
        .where(PlaceOption.id == option_id)
        .options(selectinload(PlaceOption.votes))
    )
    return (await db.execute(stmt)).scalar_one_or_none()


async def load_meeting_with_option_votes(db, meeting_id: int) -> Meeting | None:
    stmt = (
        select(Meeting)
        .where(Meeting.id == meeting_id)
        .options(
            selectinload(Meeting.organizer),
            selectinload(Meeting.participants).selectinload(MeetingParticipant.user),
            selectinload(Meeting.place_options).selectinload(PlaceOption.votes),
            selectinload(Meeting.time_options).selectinload(TimeOption.votes),
            selectinload(Meeting.selected_place),
            selectinload(Meeting.selected_time),
        )
    )
    return (await db.execute(stmt)).scalar_one_or_none()


@router.post("/{meeting_id}/place-options", response_model=MeetingRead, status_code=status.HTTP_201_CREATED)
async def add_place_option(
    meeting_id: int,
    payload: PlaceOptionIn,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Propose an extra place option (organizer or when suggestions allowed)."""
    membership = await get_membership(db, meeting_id, user.id)
    _accepted_or_forbidden(membership)
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    if meeting.status != MeetingStatus.voting:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Встреча уже не в статусе голосования",
        )
    if meeting.selected_place_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование за место уже закрыто",
        )
    if membership.role != ParticipantRole.organizer and not meeting.allow_suggestions:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Организатор запретил предлагать свои варианты",
        )

    db.add(
        PlaceOption(
            meeting_id=meeting_id,
            name=payload.name.strip(),
            category=payload.category,
            address=payload.address,
            latitude=payload.latitude,
            longitude=payload.longitude,
            proposed_by=user.id,
        )
    )
    await db.commit()
    db.expire_all()  # identity map кэширует коллекции — сбрасываем
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


def _voting_or_conflict(meeting: Meeting) -> None:
    if meeting.status != MeetingStatus.voting:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование закрыто",
        )


@router.post("/place-options/{option_id}/vote", response_model=MeetingRead)
async def vote_place_option(
    option_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Vote for a place option (idempotent)."""
    option = await load_place_option_with_votes(db, option_id)
    if option is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Вариант не найден")
    meeting_id = option.meeting_id
    membership = await get_membership(db, meeting_id, user.id)
    _accepted_or_forbidden(membership)
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    _voting_or_conflict(meeting)
    if meeting.selected_place_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование за место уже закрыто",
        )

    already = any(v.user_id == user.id for v in option.votes)
    if not already:
        db.add(PlaceVote(place_option_id=option_id, user_id=user.id))
        await db.commit()
        db.expire_all()  # identity map кэширует коллекции — сбрасываем
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.delete("/place-options/{option_id}/vote", response_model=MeetingRead)
async def unvote_place_option(
    option_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Remove the user's vote from a place option (idempotent)."""
    option = await load_place_option_with_votes(db, option_id)
    if option is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Вариант не найден")
    meeting_id = option.meeting_id
    membership = await get_membership(db, meeting_id, user.id)
    _accepted_or_forbidden(membership)
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    _voting_or_conflict(meeting)
    if meeting.selected_place_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование за место уже закрыто",
        )

    await db.execute(
        PlaceVote.__table__.delete().where(
            PlaceVote.place_option_id == option_id,
            PlaceVote.user_id == user.id,
        )
    )
    await db.commit()
    db.expire_all()  # identity map кэширует коллекции — сбрасываем
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.post("/{meeting_id}/close-place", response_model=MeetingRead)
async def close_place_voting(
    meeting_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Organizer closes the place voting with the current results.

    Winner = the option with the most votes; a tie is broken by the
    earliest created_at. Time voting (if any) keeps going.
    """
    membership = await get_membership(db, meeting_id, user.id)
    if membership.role != ParticipantRole.organizer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только организатор может закрыть голосование",
        )
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    _voting_or_conflict(meeting)
    if meeting.selected_place_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Место уже выбрано",
        )
    if not meeting.place_options:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нет вариантов места — добавить и выбрать нечего",
        )

    winner = sorted(
        meeting.place_options,
        key=lambda o: (-len(o.votes), o.created_at),
    )[0]
    meeting.selected_place_id = winner.id
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


async def load_time_option_with_votes(db, option_id: int) -> TimeOption | None:
    stmt = (
        select(TimeOption)
        .where(TimeOption.id == option_id)
        .options(selectinload(TimeOption.votes))
    )
    return (await db.execute(stmt)).scalar_one_or_none()


def _time_voting_or_conflict(meeting: Meeting) -> None:
    if meeting.status != MeetingStatus.voting:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование закрыто",
        )
    if meeting.selected_time_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование за время уже закрыто",
        )


@router.post("/{meeting_id}/time-options", response_model=MeetingRead, status_code=status.HTTP_201_CREATED)
async def add_time_option(
    meeting_id: int,
    payload: TimeOptionIn,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Propose an extra time slot (organizer or when suggestions allowed)."""
    membership = await get_membership(db, meeting_id, user.id)
    _accepted_or_forbidden(membership)
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    _time_voting_or_conflict(meeting)
    if membership.role != ParticipantRole.organizer and not meeting.allow_suggestions:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Организатор запретил предлагать свои варианты",
        )

    db.add(
        TimeOption(
            meeting_id=meeting_id,
            start_at=payload.start_at,
            proposed_by=user.id,
        )
    )
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.post("/time-options/{option_id}/vote", response_model=MeetingRead)
async def vote_time_option(
    option_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Vote for a time slot (idempotent)."""
    option = await load_time_option_with_votes(db, option_id)
    if option is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Вариант не найден")
    meeting_id = option.meeting_id
    membership = await get_membership(db, meeting_id, user.id)
    _accepted_or_forbidden(membership)
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    _time_voting_or_conflict(meeting)

    already = any(v.user_id == user.id for v in option.votes)
    if not already:
        db.add(TimeVote(time_option_id=option_id, user_id=user.id))
        await db.commit()
        db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.delete("/time-options/{option_id}/vote", response_model=MeetingRead)
async def unvote_time_option(
    option_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Remove the user's vote from a time slot (idempotent)."""
    option = await load_time_option_with_votes(db, option_id)
    if option is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Вариант не найден")
    meeting_id = option.meeting_id
    membership = await get_membership(db, meeting_id, user.id)
    _accepted_or_forbidden(membership)
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    _time_voting_or_conflict(meeting)

    await db.execute(
        TimeVote.__table__.delete().where(
            TimeVote.time_option_id == option_id,
            TimeVote.user_id == user.id,
        )
    )
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.post("/{meeting_id}/close-time", response_model=MeetingRead)
async def close_time_voting(
    meeting_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Organizer closes the time voting with the current results.

    Winner = the slot with the most votes; a tie is broken by the
    earliest created_at.
    """
    membership = await get_membership(db, meeting_id, user.id)
    if membership.role != ParticipantRole.organizer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только организатор может закрыть голосование",
        )
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    if meeting.status != MeetingStatus.voting:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Голосование закрыто",
        )
    if meeting.selected_time_id is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Время уже выбрано",
        )
    if not meeting.time_options:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Нет вариантов времени — добавить и выбрать нечего",
        )

    winner = sorted(
        meeting.time_options,
        key=lambda o: (-len(o.votes), o.created_at),
    )[0]
    meeting.selected_time_id = winner.id
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.post("/{meeting_id}/finalize", response_model=MeetingRead)
async def finalize_meeting(
    meeting_id: int,
    db: DbSession,
    user: CurrentUser,
) -> MeetingRead:
    """Organizer finalizes the meeting: voting -> scheduled.

    Requires the place to be chosen; if the meeting has time slots,
    a time must be chosen too.
    """
    membership = await get_membership(db, meeting_id, user.id)
    if membership.role != ParticipantRole.organizer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Только организатор может назначить встречу",
        )
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    if meeting is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Встреча не найдена")
    if meeting.status != MeetingStatus.voting:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Встреча уже не в статусе голосования",
        )
    if meeting.selected_place_id is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Сначала закройте голосование за место",
        )
    if meeting.time_options and meeting.selected_time_id is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Сначала закройте голосование за время",
        )

    meeting.status = MeetingStatus.scheduled
    await db.commit()
    db.expire_all()
    meeting = await load_meeting_with_option_votes(db, meeting_id)
    assert meeting is not None
    return build_meeting_read(meeting, user)


@router.get("", response_model=list[MeetingShort])
async def list_meetings(
    db: DbSession,
    user: CurrentUser,
    scope: str = Query(
        default="upcoming",
        pattern="^(upcoming|past)$",
        description="Какая вкладка: предстоящие или прошедшие",
    ),
) -> list[MeetingShort]:
    """Meetings where the current user is a participant, newest first.

    `votes_count` = сколько участников уже отдали хотя бы один голос
    (за место или время); `votes_total` = сколько участников всего.
    """
    stmt = (
        select(Meeting)
        .join(MeetingParticipant, MeetingParticipant.meeting_id == Meeting.id)
        .where(
            MeetingParticipant.user_id == user.id,
            MeetingParticipant.invite_status == InviteStatus.accepted,
            Meeting.status.in_(SCOPE_STATUSES[scope]),
        )
        .options(
            selectinload(Meeting.participants).selectinload(MeetingParticipant.user),
            selectinload(Meeting.place_options).selectinload(PlaceOption.votes),
            selectinload(Meeting.time_options).selectinload(TimeOption.votes),
        )
        .order_by(Meeting.created_at.desc())
    )
    meetings = (await db.execute(stmt)).scalars().unique().all()

    result: list[MeetingShort] = []
    for meeting in meetings:
        active = [
            p for p in meeting.participants if p.invite_status != InviteStatus.declined
        ]
        active_ids = {p.user_id for p in active}
        voted_ids = {v.user_id for o in meeting.place_options for v in o.votes} | {
            v.user_id for o in meeting.time_options for v in o.votes
        }
        result.append(
            MeetingShort(
                id=meeting.id,
                title=meeting.title,
                status=meeting.status,
                participants_count=len(active),
                votes_count=len(voted_ids & active_ids),
                votes_total=len(active),
                selected_place_name=(
                    meeting.selected_place.name if meeting.selected_place else None
                ),
                selected_time=meeting.selected_time.start_at if meeting.selected_time else None,
                participants=[UserBrief.model_validate(p.user) for p in active],
            )
        )
    return result
