"""Integration tests for invitations (subtask 10).

Covers: pending invitations list, accept / decline, idempotency of
respond, organizer exclusion, voting guard for pending users and the
effect of the answer on the meetings list and vote totals.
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


def test_invitations_flow(client: TestClient) -> None:
    masha = _register(client, "imasha@test.io", "Маша")
    vasya = _register(client, "ivasya@test.io", "Вася")
    dima = _register(client, "idima@test.io", "Дима")

    response = client.post(
        "/api/meetings",
        headers=_auth(masha),
        json={
            "title": "Настольный вечер",
            "description": "Соберёмся поиграть?",
            "participant_ids": [_me_id(client, vasya), _me_id(client, dima)],
            "place_options": [{"name": "Дом Маши"}, {"name": "Антикафе"}],
            "time_options": [{"start_at": "2026-12-12T18:00:00"}],
        },
    )
    assert response.status_code == 201, response.text
    meeting_id = response.json()["id"]

    # Список встреч не показывает pending-встречу
    titles = [m["title"] for m in client.get(
        "/api/meetings?scope=upcoming", headers=_auth(vasya)
    ).json()]
    assert "Настольный вечер" not in titles

    # Приглашения видят оба приглашённых
    invitations = client.get("/api/meetings/invitations", headers=_auth(vasya)).json()
    assert [m["id"] for m in invitations] == [meeting_id]
    assert invitations[0]["title"] == "Настольный вечер"
    assert invitations[0]["votes_total"] == 1  # только организатор accepted
    # Организатор не видит собственных приглашений
    assert client.get("/api/meetings/invitations", headers=_auth(masha)).json() == []

    # Pending не может голосовать
    assert (
        client.post(
            "/api/meetings/place-options/1/vote", headers=_auth(vasya)
        ).status_code
        == 403
    )

    # Дима отклоняет — встреча исчезает из его приглашений
    response = client.post(
        f"/api/meetings/{meeting_id}/respond", headers=_auth(dima), json={"response": "declined"}
    )
    assert response.status_code == 200, response.text
    assert client.get("/api/meetings/invitations", headers=_auth(dima)).json() == []
    # Отклонённый не видит встречу в списках
    assert client.get(f"/api/meetings/{meeting_id}", headers=_auth(dima)).status_code == 200  # деталь ещё доступна
    assert "Настольный вечер" not in [
        m["title"] for m in client.get("/api/meetings?scope=upcoming", headers=_auth(dima)).json()
    ]

    # Повторный ответ — 409
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/respond", headers=_auth(dima), json={"response": "accepted"}
        ).status_code
        == 409
    )

    # Организатор не отвечает на приглашение
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/respond", headers=_auth(masha), json={"response": "accepted"}
        ).status_code
        == 409
    )

    # Вася принимает: встреча появляется в списке, голосовать можно
    response = client.post(
        f"/api/meetings/{meeting_id}/respond", headers=_auth(vasya), json={"response": "accepted"}
    )
    assert response.status_code == 200, response.text
    assert client.get("/api/meetings/invitations", headers=_auth(vasya)).json() == []

    titles = [m["title"] for m in client.get(
        "/api/meetings?scope=upcoming", headers=_auth(vasya)
    ).json()]
    assert "Настольный вечер" in titles

    # votes_total теперь 2 (Маша + Вася; Дима declined исключён)
    detail = client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).json()
    assert detail["votes_total"] == 2
    assert detail["votes_count"] == 0

    # После принятия голос проходит
    assert (
        client.post(
            "/api/meetings/place-options/1/vote", headers=_auth(vasya)
        ).status_code
        == 200
    )
    detail = client.get(f"/api/meetings/{meeting_id}", headers=_auth(vasya)).json()
    assert detail["votes_count"] == 1


def test_invite_after_creation(client: TestClient) -> None:
    """Organizer invites / uninvites extra people after the meeting exists."""
    masha = _register(client, "jmasha@test.io", "Маша")
    vasya = _register(client, "jvasya@test.io", "Вася")
    dima = _register(client, "jdima@test.io", "Дима")
    vasya_id = _me_id(client, vasya)
    dima_id = _me_id(client, dima)

    response = client.post(
        "/api/meetings",
        headers=_auth(masha),
        json={"title": "Кино", "place_options": [{"name": "Октябрь"}]},
    )
    assert response.status_code == 201, response.text
    meeting_id = response.json()["id"]

    # Не-организатор не может приглашать
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/invite",
            headers=_auth(vasya),
            json={"contact": "jdima@test.io"},
        ).status_code
        == 404  # Вася не участник встречи
    )

    # Приглашение по контакту
    response = client.post(
        f"/api/meetings/{meeting_id}/invite", headers=_auth(masha), json={"contact": "jvasya@test.io"}
    )
    assert response.status_code == 201, response.text
    participants = response.json()["participants"]
    assert len(participants) == 2
    assert participants[1]["user"]["id"] == vasya_id
    assert participants[1]["invite_status"] == "pending"

    # Повторное приглашение того же — 409
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/invite", headers=_auth(masha), json={"user_id": vasya_id}
        ).status_code
        == 409
    )

    # Несуществующий пользователь — 404
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/invite", headers=_auth(masha), json={"contact": "no@ne.io"}
        ).status_code
        == 404
    )
    # Пустой payload — 422
    assert (
        client.post(f"/api/meetings/{meeting_id}/invite", headers=_auth(masha), json={}).status_code
        == 422
    )

    # Приглашённый видит встречу в своих приглашениях и может ответить
    invitations = client.get("/api/meetings/invitations", headers=_auth(vasya)).json()
    assert [m["id"] for m in invitations] == [meeting_id]

    # Отмена приглашения не-организатором — 403 (Вася уже приглашён, но member)
    assert (
        client.delete(
            f"/api/meetings/{meeting_id}/invite/{vasya_id}", headers=_auth(vasya)
        ).status_code
        == 403
    )

    # Вася принимает, Диму приглашаем и отменяем
    client.post(
        f"/api/meetings/{meeting_id}/respond", headers=_auth(vasya), json={"response": "accepted"}
    )
    client.post(
        f"/api/meetings/{meeting_id}/invite", headers=_auth(masha), json={"user_id": dima_id}
    )
    # Отменить ответившее приглашение нельзя — 409
    assert (
        client.delete(
            f"/api/meetings/{meeting_id}/invite/{vasya_id}", headers=_auth(masha)
        ).status_code
        == 409
    )
    # Отмена pending Димы — 200, участник удалён
    response = client.delete(
        f"/api/meetings/{meeting_id}/invite/{dima_id}", headers=_auth(masha)
    )
    assert response.status_code == 200, response.text
    assert [p["user"]["id"] for p in response.json()["participants"]] == [ _me_id(client, masha), vasya_id]
    # Повторная отмена — 404
    assert (
        client.delete(
            f"/api/meetings/{meeting_id}/invite/{dima_id}", headers=_auth(masha)
        ).status_code
        == 404
    )

    # После финализации приглашать нельзя — 409
    place = client.get(f"/api/meetings/{meeting_id}", headers=_auth(masha)).json()["place_options"][0]
    client.post(f"/api/meetings/place-options/{place['id']}/vote", headers=_auth(masha))
    client.post(f"/api/meetings/{meeting_id}/close-place", headers=_auth(masha))
    client.post(f"/api/meetings/{meeting_id}/finalize", headers=_auth(masha))
    assert (
        client.post(
            f"/api/meetings/{meeting_id}/invite", headers=_auth(masha), json={"user_id": dima_id}
        ).status_code
        == 409
    )
