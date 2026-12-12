import os
from pathlib import Path

import pytest
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import create_engine, inspect
from sqlmodel import SQLModel

import app.models  # noqa: F401  (registers tables in SQLModel.metadata)
from alembic import command

BACKEND = Path(__file__).resolve().parent.parent

pytestmark = pytest.mark.skipif(
    bool(os.getenv("TEST_DATABASE_URL")), reason="SQLite-only, runs in the default test pass"
)


@pytest.fixture
def db_url(tmp_path, monkeypatch):
    url = f"sqlite:///{tmp_path / 'migrations.db'}"
    # alembic/env.py reads the URL from app.config.settings.
    monkeypatch.setattr("app.config.settings.database_url", url)
    return url


def _alembic() -> Config:
    return Config(str(BACKEND / "alembic.ini"))


def test_upgrade_creates_tables_and_downgrade_removes_them(db_url):
    command.upgrade(_alembic(), "head")
    tables = set(inspect(create_engine(db_url)).get_table_names())
    assert {"users", "lists", "tasks", "study_days"} <= tables

    command.downgrade(_alembic(), "base")
    assert inspect(create_engine(db_url)).get_table_names() == ["alembic_version"]


def test_migrations_match_models(db_url):
    command.upgrade(_alembic(), "head")
    with create_engine(db_url).connect() as connection:
        diff = compare_metadata(MigrationContext.configure(connection), SQLModel.metadata)
    assert diff == []
