"""Seed demo data for subtask 5 verification (run: python scripts/seed_demo.py)."""

import asyncio
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.config import settings
from app.core.security import hash_password
from app.models.enums import InviteStatus, MeetingStatus, ParticipantRole
from app.models.meeting import Meeting, MeetingParticipant
from app.models.place import PlaceOption, PlaceVote
from app.models.time import TimeOption, TimeVote
from app.models.user import User

ENGINE = create_async_engine(settings.database_url)
Session = async_sessionmaker(ENGINE, expire_on_commit=False)


async def get_or_create_user(session, contact: str, name: str, color: str) -> User:
    user = (
        await session.execute(select(User).where(User.contact == contact))
    ).scalar_one_or_none()
    if user is None:
        user = User(
            contact=contact,
            name=name,
            avatar_color=color,
            hashed_password=hash_password("secret123"),
        )
        session.add(user)
        await session.flush()
    return user


async def main() -> None:
    async with Session() as session:
        # Idempotency: skip if demo meetings already exist
        existing = (
            await session.execute(
                select(Meeting).where(Meeting.title == "Планы на пятницу")
            )
        ).scalar_one_or_none()
        if existing is not None:
            print("Demo data already present, skipping.")
            return

        masha = await get_or_create_user(session, "masha@test.ru", "Маша", "#F0623D")
        vasya = await get_or_create_user(session, "vasya@test.ru", "Вася", "#4F5BED")
        dima = await get_or_create_user(session, "dima@test.ru", "Дима", "#1E9E6A")
        await session.flush()

        # --- Meeting 1: voting, 2 of 3 voted ---
        m1 = Meeting(
            title="Планы на пятницу",
            description="Собираемся после учёбы",
            status=MeetingStatus.voting,
            organizer_id=masha.id,
        )
        session.add(m1)
        await session.flush()
        session.add_all(
            [
                MeetingParticipant(
                    meeting_id=m1.id, user_id=masha.id, role=ParticipantRole.organizer,
                    invite_status=InviteStatus.accepted,
                ),
                MeetingParticipant(
                    meeting_id=m1.id, user_id=vasya.id, role=ParticipantRole.member,
                    invite_status=InviteStatus.accepted,
                ),
                MeetingParticipant(
                    meeting_id=m1.id, user_id=dima.id, role=ParticipantRole.member,
                    invite_status=InviteStatus.accepted,
                ),
            ]
        )
        p_coffee = PlaceOption(
            meeting_id=m1.id, name="Кофейня «Зёрна»", category="Кофе и десерты",
            address="ул. Ленина, 5", proposed_by=masha.id,
        )
        p_pizza = PlaceOption(
            meeting_id=m1.id, name="Пиццерия «Печорин»", category="Пицца и разговоры",
            address="пр. Мира, 21", proposed_by=vasya.id,
        )
        t1 = TimeOption(
            meeting_id=m1.id,
            start_at=datetime.now(timezone.utc) + timedelta(days=2),
            proposed_by=masha.id,
        )
        t2 = TimeOption(
            meeting_id=m1.id,
            start_at=datetime.now(timezone.utc) + timedelta(days=2, hours=3),
            proposed_by=dima.id,
        )
        session.add_all([p_coffee, p_pizza, t1, t2])
        await session.flush()
        # Маша и Вася проголосовали, Дима — ещё нет
        session.add_all(
            [
                PlaceVote(place_option_id=p_coffee.id, user_id=masha.id),
                PlaceVote(place_option_id=p_coffee.id, user_id=vasya.id),
                TimeVote(time_option_id=t1.id, user_id=masha.id),
                TimeVote(time_option_id=t1.id, user_id=vasya.id),
            ]
        )

        # --- Meeting 2: scheduled with selected place/time ---
        m2 = Meeting(
            title="Кофе после пар",
            status=MeetingStatus.scheduled,
            organizer_id=vasya.id,
        )
        session.add(m2)
        await session.flush()
        p_zerna = PlaceOption(
            meeting_id=m2.id, name="Кофейня «Зёрна»", category="Кофе и десерты",
            proposed_by=vasya.id,
        )
        t_saturday = TimeOption(
            meeting_id=m2.id,
            start_at=datetime.now(timezone.utc) + timedelta(days=4),
            proposed_by=vasya.id,
        )
        session.add_all([p_zerna, t_saturday])
        await session.flush()
        m2.selected_place_id = p_zerna.id
        m2.selected_time_id = t_saturday.id
        session.add_all(
            [
                MeetingParticipant(
                    meeting_id=m2.id, user_id=masha.id, role=ParticipantRole.member,
                    invite_status=InviteStatus.accepted,
                ),
                MeetingParticipant(
                    meeting_id=m2.id, user_id=vasya.id, role=ParticipantRole.organizer,
                    invite_status=InviteStatus.accepted,
                ),
            ]
        )

        # --- Meeting 3: past ---
        m3 = Meeting(
            title="Кино «Дюна 2»",
            status=MeetingStatus.past,
            organizer_id=dima.id,
        )
        session.add(m3)
        await session.flush()
        p_kino = PlaceOption(
            meeting_id=m3.id, name="Кинотеатр «Октябрь»", proposed_by=dima.id
        )
        t_past = TimeOption(
            meeting_id=m3.id,
            start_at=datetime.now(timezone.utc) - timedelta(days=3),
            proposed_by=dima.id,
        )
        session.add_all([p_kino, t_past])
        await session.flush()
        m3.selected_place_id = p_kino.id
        m3.selected_time_id = t_past.id
        session.add_all(
            [
                MeetingParticipant(
                    meeting_id=m3.id, user_id=masha.id, role=ParticipantRole.member,
                    invite_status=InviteStatus.accepted,
                ),
                MeetingParticipant(
                    meeting_id=m3.id, user_id=dima.id, role=ParticipantRole.organizer,
                    invite_status=InviteStatus.accepted,
                ),
            ]
        )

        await session.commit()
        print("Seeded: 3 meetings (voting / scheduled / past), users: Маша, Вася, Дима")


asyncio.run(main())
