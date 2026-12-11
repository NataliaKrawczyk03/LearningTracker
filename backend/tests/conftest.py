"""Tests run on in-memory SQLite, or on Postgres when TEST_DATABASE_URL is set (CI).

They never need DATABASE_URL and never touch Neon.
"""

import os
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.clock import get_today
from app.db import enable_sqlite_foreign_keys, get_session
from app.main import app

# Fixed "today" for tests (a Saturday), used as the study day by /time.
TODAY = date(2026, 11, 7)


def _make_engine():
    url = os.getenv("TEST_DATABASE_URL")
    if url:
        return create_engine(url.replace("postgresql://", "postgresql+psycopg://", 1))
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    enable_sqlite_foreign_keys(engine)
    return engine


@pytest.fixture
def engine():
    engine = _make_engine()
    SQLModel.metadata.drop_all(engine)
    SQLModel.metadata.create_all(engine)
    yield engine
    SQLModel.metadata.drop_all(engine)
    engine.dispose()


@pytest.fixture
def session(engine):
    with Session(engine) as session:
        yield session


@pytest.fixture
def client(engine):
    def _session_override():
        with Session(engine) as db_session:
            yield db_session

    app.dependency_overrides[get_session] = _session_override
    app.dependency_overrides[get_today] = lambda: TODAY
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def login_header(client: TestClient, email: str) -> dict[str, str]:
    """Register a user and return their Authorization header."""
    password = "TajneHaslo123"
    client.post(
        "/api/auth/register",
        json={"email": email, "name": "Test", "last_name": "User", "password": password},
    )
    token = client.post("/api/auth/login", json={"email": email, "password": password})
    return {"Authorization": f"Bearer {token.json()['access_token']}"}


@pytest.fixture
def auth_client(client):
    client.headers.update(login_header(client, "anna@example.com"))
    return client
