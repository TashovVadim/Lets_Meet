"""Integration tests for time voting (subtask 8).

Covers: vote / unvote / re-vote on time slots, suggesting extra slots,
organizer-only close-time, tie-break by created_at and the interaction
between place and time voting (independent closings).
"""

import asyncio

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import app  # noqa: F401 - imports all models onto Base.metadata


@pytest.fixture()
def client():
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    session_factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)

    async def override_get_db():
        async with session_factory() as session:
            yield session

    async def create_all() -> None:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    asyncio.run(create_all())
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
    asyncio.run(engine.dispose())


def _register(client: TestClient, contact: str, name: str) -> str:
    response = client.post(
        "/api/auth/register",
        json={"contact": contact, "name": name, "password": "secret123"},
    )
    assert response.status_code == 201, response.text
    return response.json()["access_token"]


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _me_id(client: TestClient, token: str) -> int:
    return client.get("/api/auth/me", headers=_auth(token)).json()["id"]


def _make_meeting(client: TestClient, organizer_token: str, invitee_id: int, invitee_token: str) -> dict:
    response = client.post(
        "/api/meetings",
        headers=_auth(organizer_token),
        json={
            "title": "Тест время",
            "allow_suggestions": True,
            "participant_ids": [invitee_id],
            "place_options": [{"name": "Место"}],
            "time_options": [
                {"start_at": "2026-12-05T14:00:00"},
                {"start_at": "2026-12-05T18:00:00"},
            ],
        },
    )
    assert response.status_code == 201, response.text
    meeting = response.json()
    # Приглашённый сразу принимает приглашение
    response = client.post(
        f"/api/meetings/{meeting['id']}/respond",
        headers=_auth(invitee_token),
        json={"response": "accepted"},
    )
    assert response.status_code == 200, response.text
    return meeting


def test_time_voting_flow(client: TestClient) -> None:
    masha = _register(client, "tmasha@test.io", "Маша")
    vasya = _register(client, "tvasya@test.io", "Вася")
    meeting = _make_meeting(client, masha, _me_id(client, vasya), vasya)
    meeting_id = meeting["id"]
    t1, t2 = meeting["time_options"]

    # Вася голосует за поздний слот; повтор идемпотентен
    client.post(f"/api/meetings/time-options/{t2['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/time-options/{t2['id']}/vote", headers=_auth(vasya))
    detail = client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).json()
    assert [o["vote_count"] for o in detail["time_options"]] == [0, 1]
    assert detail["time_options"][1]["voted_by_me"]
    assert detail["votes_count"] == 1

    # Воздержание
    assert client.delete(
        f"/api/meetings/time-options/{t2['id']}/vote", headers=_auth(vasya)
    ).status_code == 200
    detail = client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).json()
    assert detail["votes_count"] == 0

    # Вася предлагает свой слот (allow_suggestions=True)
    response = client.post(
        f"/api/meetings/{meeting_id}/time-options",
        headers=_auth(vasya),
        json={"start_at": "2026-12-06T12:00:00"},
    )
    assert response.status_code == 201, response.text
    detail = response.json()
    assert len(detail["time_options"]) == 3

    # Явный победитель: оба голосуют за t1
    client.post(f"/api/meetings/time-options/{t1['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/time-options/{t1['id']}/vote", headers=_auth(masha))

    # Не-организатор не может закрыть
    assert (
        client.post(f"/api/meetings/{meeting_id}/close-time", headers=_auth(vasya)).status_code
        == 403
    )

    response = client.post(f"/api/meetings/{meeting_id}/close-time", headers=_auth(masha))
    assert response.status_code == 200, response.text
    detail = response.json()
    assert detail["selected_time_id"] == t1["id"]

    # После закрытия голосовать/снимать/предлагать нельзя
    assert (
        client.post(
            f"/api/meetings/time-options/{t2['id']}/vote", headers=_auth(vasya)
        ).status_code
        == 409
    )
    assert (
        client.delete(
            f"/api/meetings/time-options/{t1['id']}/vote", headers=_auth(masha)
        ).status_code
        == 409
    )
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/time-options",
            headers=_auth(masha),
            json={"start_at": "2026-12-07T10:00:00"},
        ).status_code
        == 409
    )
    assert (
        client.post(f"/api/meetings/{meeting_id}/close-time", headers=_auth(masha)).status_code
        == 409
    )


def test_place_and_time_voting_are_independent(client: TestClient) -> None:
    """Закрытие места не блокирует голосование за время и наоборот."""
    masha = _register(client, "pmasha@test.io", "Маша")
    vasya = _register(client, "pvasya@test.io", "Вася")
    meeting = _make_meeting(client, masha, _me_id(client, vasya), vasya)
    meeting_id = meeting["id"]
    place = meeting["place_options"][0]
    t1, t2 = meeting["time_options"]

    # Закрываем место
    client.post(f"/api/meetings/place-options/{place['id']}/vote", headers=_auth(masha))
    response = client.post(f"/api/meetings/{meeting_id}/close-place", headers=_auth(masha))
    assert response.status_code == 200
    assert response.json()["selected_place_id"] == place["id"]

    # Время всё ещё голосуется: Вася голосует за поздний слот и выигрывает
    client.post(f"/api/meetings/time-options/{t2['id']}/vote", headers=_auth(vasya))
    response = client.post(f"/api/meetings/{meeting_id}/close-time", headers=_auth(masha))
    assert response.status_code == 200
    detail = response.json()
    assert detail["selected_time_id"] == t2["id"]

    # Список встреч показывает выбранное место и время
    response = client.get("/api/meetings?scope=upcoming", headers=_auth(vasya))
    assert response.status_code == 200
    short = [m for m in response.json() if m["id"] == meeting_id][0]
    assert short["selected_place_name"] == "Место"
    assert short["selected_time"] is not None


def test_close_time_tie_break_by_created_at(client: TestClient) -> None:
    """Ничья 1:1 → побеждает слот, созданный раньше."""
    masha = _register(client, "tiemasha@test.io", "Маша")
    vasya = _register(client, "tievasya@test.io", "Вася")
    meeting = _make_meeting(client, masha, _me_id(client, vasya), vasya)
    t1, t2 = meeting["time_options"]

    client.post(f"/api/meetings/time-options/{t1['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/time-options/{t2['id']}/vote", headers=_auth(masha))

    response = client.post(f"/api/meetings/{meeting['id']}/close-time", headers=_auth(masha))
    assert response.status_code == 200, response.text
    assert response.json()["selected_time_id"] == t1["id"]
