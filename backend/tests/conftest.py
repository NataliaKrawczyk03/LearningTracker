"""Tests run on in-memory SQLite, or on Postgres when TEST_DATABASE_URL is set (CI).

They never need DATABASE_URL and never touch Neon.
"""

import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.pool import StaticPool
from sqlmodel import Session, SQLModel, create_engine

from app.db import enable_sqlite_foreign_keys, get_session
from app.main import app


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
    """TestClient whose requests use the test database."""

    def _session_override():
        with Session(engine) as db_session:
            yield db_session

    app.dependency_overrides[get_session] = _session_override
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
