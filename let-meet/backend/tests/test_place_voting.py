"""Integration tests for place voting (subtask 7).

Covers: detail access permissions, vote / unvote (abstention),
organizer-only close and the created_at tie-break rule.
"""

import asyncio

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.db.session import get_db
from app.main import app  # noqa: F401 - imports all models onto Base.metadata
from app.db.base import Base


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


def _accept(client: TestClient, token: str, meeting_id: int) -> None:
    response = client.post(
        f"/api/meetings/{meeting_id}/respond",
        headers=_auth(token),
        json={"response": "accepted"},
    )
    assert response.status_code == 200, response.text


def test_place_voting_flow(client: TestClient) -> None:
    masha = _register(client, "masha@test.io", "Маша")
    vasya = _register(client, "vasya@test.io", "Вася")
    vasya_id = _me_id(client, vasya)

    # Маша создаёт встречу с двумя вариантами места и приглашает Васю
    response = client.post(
        "/api/meetings",
        headers=_auth(masha),
        json={
            "title": "Тест встреча",
            "allow_suggestions": True,
            "participant_ids": [vasya_id],
            "place_options": [{"name": "Первый вариант"}, {"name": "Второй вариант"}],
            "time_options": [],
        },
    )
    assert response.status_code == 201, response.text
    meeting = response.json()
    meeting_id = meeting["id"]
    o1, o2 = meeting["place_options"]
    assert o1["vote_count"] == 0 and not o1["voted_by_me"]

    # Приглашённый (pending) участник видит встречу
    assert client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).status_code == 200
    _accept(client, vasya, meeting_id)

    # Посторонний не видит
    stranger = _register(client, "stranger@test.io", "Чужой")
    assert client.get(f"/api/meetings/{meeting_id}", headers=_auth(stranger)).status_code == 404

    # Вася голосует за второй вариант; повторный голос идемпотентен
    client.post(f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(vasya))
    detail = client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).json()
    assert [o["vote_count"] for o in detail["place_options"]] == [0, 1]
    assert detail["votes_count"] == 1
    assert detail["place_options"][1]["voted_by_me"]

    # Воздержание: снял голос — votes_count снова 0
    assert client.delete(
        f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(vasya)
    ).status_code == 200
    detail = client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).json()
    assert detail["votes_count"] == 0

    # Не-организатор не может закрыть голосование
    assert (
        client.post(f"/api/meetings/{meeting_id}/close-place", headers=_auth(vasya)).status_code
        == 403
    )

    # Оба голосуют за «Второй вариант» → явный победитель 2:0
    client.post(f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(masha))

    response = client.post(f"/api/meetings/{meeting_id}/close-place", headers=_auth(masha))
    assert response.status_code == 200, response.text
    detail = response.json()
    assert detail["selected_place_id"] == o2["id"]

    # После закрытия голосовать/снимать голос за место нельзя
    assert (
        client.post(
            f"/api/meetings/place-options/{o1['id']}/vote", headers=_auth(vasya)
        ).status_code
        == 409
    )
    assert (
        client.delete(
            f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(masha)
        ).status_code
        == 409
    )

    # Повторное закрытие — 409
    assert (
        client.post(f"/api/meetings/{meeting_id}/close-place", headers=_auth(masha)).status_code
        == 409
    )


def test_close_place_tie_break_by_created_at(client: TestClient) -> None:
    """Ничья 1:1 → побеждает вариант, созданный раньше."""
    masha = _register(client, "masha2@test.io", "Маша")
    vasya = _register(client, "vasya2@test.io", "Вася")

    response = client.post(
        "/api/meetings",
        headers=_auth(masha),
        json={
            "title": "Ничья",
            "participant_ids": [_me_id(client, vasya)],
            "place_options": [{"name": "Старый"}, {"name": "Новый"}],
            "time_options": [],
        },
    )
    assert response.status_code == 201
    meeting = response.json()
    o1, o2 = meeting["place_options"]  # o1 создан раньше o2

    _accept(client, vasya, meeting["id"])

    # 1:1: Вася за «Старый», Маша за «Новый»
    client.post(f"/api/meetings/place-options/{o1['id']}/vote", headers=_auth(vasya))
    client.post(f"/api/meetings/place-options/{o2['id']}/vote", headers=_auth(masha))

    response = client.post(f"/api/meetings/{meeting['id']}/close-place", headers=_auth(masha))
    assert response.status_code == 200, response.text
    assert response.json()["selected_place_id"] == o1["id"]
