"""Integration tests for profile management (subtask 11).

Covers: PATCH /users/me (name, avatar color), validation errors,
authentication requirement and the /auth/me reflection of changes.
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


def _auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _register(client: TestClient, contact: str, name: str) -> str:
    response = client.post(
        "/api/auth/register",
        json={"contact": contact, "name": name, "password": "secret123"},
    )
    assert response.status_code == 201, response.text
    return response.json()["access_token"]


def test_update_profile(client: TestClient) -> None:
    masha = _register(client, "pmasha@test.io", "Маша")

    # Обновляем имя и цвет
    response = client.patch(
        "/api/users/me",
        headers=_auth(masha),
        json={"name": "Маша Петрова", "avatar_color": "#1E9E6A"},
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["name"] == "Маша Петрова"
    assert data["avatar_color"] == "#1E9E6A"
    assert data["contact"] == "pmasha@test.io"
    assert "created_at" in data

    # /auth/me отражает изменения
    me = client.get("/api/auth/me", headers=_auth(masha)).json()
    assert me["name"] == "Маша Петрова"
    assert me["avatar_color"] == "#1E9E6A"

    # Частичное обновление: только имя, цвет остаётся
    response = client.patch(
        "/api/users/me", headers=_auth(masha), json={"name": "  Маша  "}
    )
    assert response.status_code == 200, response.text
    data = response.json()
    assert data["name"] == "Маша"  # пробелы обрезаны
    assert data["avatar_color"] == "#1E9E6A"

    # Пустой payload — без изменений
    response = client.patch("/api/users/me", headers=_auth(masha), json={})
    assert response.status_code == 200, response.text
    assert response.json()["name"] == "Маша"


def test_update_profile_validation(client: TestClient) -> None:
    masha = _register(client, "pvmasha@test.io", "Маша")

    # Неверный формат цвета
    for bad_color in ("red", "4F5BED", "#12345", "#GGHHII", ""):
        assert (
            client.patch(
                "/api/users/me", headers=_auth(masha), json={"avatar_color": bad_color}
            ).status_code
            == 422
        ), bad_color

    # Пустое имя
    assert (
        client.patch("/api/users/me", headers=_auth(masha), json={"name": "   "}).status_code
        == 422
    )
    # Слишком длинное имя
    assert (
        client.patch(
            "/api/users/me", headers=_auth(masha), json={"name": "А" * 81}
        ).status_code
        == 422
    )

    # После ошибок профиль не изменился
    me = client.get("/api/auth/me", headers=_auth(masha)).json()
    assert me["name"] == "Маша"


def test_update_profile_requires_auth(client: TestClient) -> None:
    assert client.patch("/api/users/me", json={"name": "X"}).status_code == 401
    assert (
        client.patch(
            "/api/users/me",
            headers=_auth("invalid.token.here"),
            json={"name": "X"},
        ).status_code
        == 401
    )


def test_profile_visible_to_others(client: TestClient) -> None:
    """Updated name/color show up in user search for other users."""
    masha = _register(client, "pvsmasha@test.io", "Маша")
    vasya = _register(client, "pvsvasya@test.io", "Вася")

    client.patch(
        "/api/users/me",
        headers=_auth(masha),
        json={"name": "Маша П.", "avatar_color": "#8B4FD6"},
    )

    results = client.get("/api/users?q=Маша", headers=_auth(vasya)).json()
    assert len(results) == 1
    assert results[0]["name"] == "Маша П."
    assert results[0]["avatar_color"] == "#8B4FD6"
