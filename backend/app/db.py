import os
from collections.abc import Iterator

from sqlalchemy import event
from sqlalchemy.engine import Engine
from sqlalchemy.pool import NullPool
from sqlmodel import Session, create_engine

from app.config import settings


def make_engine(url: str) -> Engine:
    if url.startswith("sqlite"):
        engine = create_engine(url, connect_args={"check_same_thread": False})
        enable_sqlite_foreign_keys(engine)
        return engine
    if os.getenv("VERCEL"):
        # Serverless functions can't keep a connection pool between invocations.
        return create_engine(url, poolclass=NullPool)
    return create_engine(url, pool_pre_ping=True)


def enable_sqlite_foreign_keys(engine: Engine) -> None:
    """Without this SQLite ignores foreign keys, ON DELETE CASCADE and SET NULL."""

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_connection, _record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


engine = make_engine(settings.sqlalchemy_url)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
