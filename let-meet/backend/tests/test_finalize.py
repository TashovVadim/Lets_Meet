"""Integration tests for meeting finalization (subtask 9).

Covers: organizer-only finalize, 409 until place/time are chosen,
voting -> scheduled transition, list scoping after finalize.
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


def test_finalize_flow(client: TestClient) -> None:
    masha = _register(client, "fmasha@test.io", "Маша")
    vasya = _register(client, "fvasya@test.io", "Вася")
    response = client.post(
        "/api/meetings",
        headers=_auth(masha),
        json={
            "title": "Финал",
            "participant_ids": [_me_id(client, vasya)],
            "place_options": [{"name": "Кафе"}],
            "time_options": [{"start_at": "2026-12-10T15:00:00"}],
        },
    )
    assert response.status_code == 201, response.text
    meeting = response.json()
    meeting_id = meeting["id"]
    place = meeting["place_options"][0]
    time_opt = meeting["time_options"][0]

    # Нельзя финализировать до выбора места и времени
    assert (
        client.post(f"/api/meetings/{meeting_id}/finalize", headers=_auth(masha)).status_code
        == 409
    )

    # Выбрали место — всё ещё 409 (время не выбрано)
    client.post(f"/api/meetings/place-options/{place['id']}/vote", headers=_auth(masha))
    client.post(f"/api/meetings/{meeting_id}/close-place", headers=_auth(masha))
    assert (
        client.post(f"/api/meetings/{meeting_id}/finalize", headers=_auth(masha)).status_code
        == 409
    )

    # Не-организатор не может финализировать
    client.post(
        f"/api/meetings/{meeting_id}/respond", headers=_auth(vasya), json={"response": "accepted"}
    )
    client.post(f"/api/meetings/time-options/{time_opt['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/{meeting_id}/close-time", headers=_auth(masha))
    assert (
        client.post(f"/api/meetings/{meeting_id}/finalize", headers=_auth(vasya)).status_code
        == 403
    )

    # Финализация
    response = client.post(f"/api/meetings/{meeting_id}/finalize", headers=_auth(masha))
    assert response.status_code == 200, response.text
    detail = response.json()
    assert detail["status"] == "scheduled"
    assert detail["selected_place_id"] == place["id"]
    assert detail["selected_time_id"] == time_opt["id"]

    # Повторная финализация — 409
    assert (
        client.post(f"/api/meetings/{meeting_id}/finalize", headers=_auth(masha)).status_code
        == 409
    )

    # После финализации голосование закрыто (status != voting)
    assert (
        client.post(
            f"/api/meetings/place-options/{place['id']}/vote", headers=_auth(vasya)
        ).status_code
        == 409
    )

    # Списки: встреча переехала в upcoming (scheduled входит туда),
    # selected place/time заполнены
    response = client.get("/api/meetings?scope=upcoming", headers=_auth(vasya))
    upcoming = [m for m in response.json() if m["id"] == meeting_id]
    assert len(upcoming) == 1
    assert upcoming[0]["status"] == "scheduled"
    assert upcoming[0]["selected_place_name"] == "Кафе"
    assert upcoming[0]["selected_time"] is not None


def test_finalize_meeting_without_time_options(client: TestClient) -> None:
    """Встреча без слотов времени финализируется сразу после выбора места."""
    masha = _register(client, "ntime@test.io", "Маша")
    response = client.post(
        "/api/meetings",
        headers=_auth(masha),
        json={
            "title": "Без времени",
            "place_options": [{"name": "Парк"}],
        },
    )
    meeting = response.json()
    place = meeting["place_options"][0]

    client.post(f"/api/meetings/place-options/{place['id']}/vote", headers=_auth(masha))
    client.post(f"/api/meetings/{meeting['id']}/close-place", headers=_auth(masha))

    response = client.post(f"/api/meetings/{meeting['id']}/finalize", headers=_auth(masha))
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "scheduled"
    assert response.json()["selected_time_id"] is None
