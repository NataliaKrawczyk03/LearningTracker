"""Natalia's schema: users 1 → N lists, tasks, study_days; lists 1 → N tasks.

Remaining time (planned - spent) and the streak are computed, not stored.
"""

from datetime import UTC, date, datetime
from enum import StrEnum

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlmodel import Field, SQLModel


def _now() -> datetime:
    return datetime.now(UTC)


def _created_at() -> Column:
    return Column(
        DateTime(timezone=True),
        nullable=False,
        default=_now,
        server_default=text("CURRENT_TIMESTAMP"),
    )


def _user_fk() -> Column:
    return Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)


DEFAULT_DAILY_GOAL = 60


class TaskStatus(StrEnum):
    todo = "todo"
    in_progress = "in_progress"
    done = "done"


class User(SQLModel, table=True):
    __tablename__ = "users"

    id: int | None = Field(default=None, primary_key=True)
    email: str = Field(sa_column=Column(Text, nullable=False, unique=True))
    name: str = Field(sa_column=Column(Text, nullable=False))
    last_name: str = Field(sa_column=Column(Text, nullable=False))
    password_hash: str = Field(sa_column=Column(Text, nullable=False))
    active: bool = Field(
        default=True,
        sa_column=Column(Boolean, nullable=False, default=True, server_default=text("true")),
    )
    daily_goal_minutes: int = Field(
        default=DEFAULT_DAILY_GOAL,
        sa_column=Column(
            Integer,
            CheckConstraint(
                "daily_goal_minutes BETWEEN 1 AND 1440", name="users_daily_goal_minutes_check"
            ),
            nullable=False,
            default=DEFAULT_DAILY_GOAL,
            server_default=str(DEFAULT_DAILY_GOAL),
        ),
    )
    created_at: datetime = Field(default_factory=_now, sa_column=_created_at())


class TaskList(SQLModel, table=True):
    __tablename__ = "lists"
    __table_args__ = (Index("idx_lists_user_id", "user_id"),)

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(sa_column=_user_fk())
    title: str = Field(sa_column=Column(Text, nullable=False))
    description: str | None = Field(default=None, sa_column=Column(Text, nullable=True))
    created_at: datetime = Field(default_factory=_now, sa_column=_created_at())


class Task(SQLModel, table=True):
    __tablename__ = "tasks"
    __table_args__ = (
        CheckConstraint("planned_minutes >= 0", name="tasks_planned_minutes_check"),
        CheckConstraint("spent_minutes >= 0", name="tasks_spent_minutes_check"),
        CheckConstraint("status IN ('todo', 'in_progress', 'done')", name="tasks_status_check"),
        Index("idx_tasks_user_id", "user_id"),
        Index("idx_tasks_list_id", "list_id"),
    )

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(sa_column=_user_fk())
    # Deleting a list keeps its tasks, they just lose the list.
    list_id: int | None = Field(
        default=None,
        sa_column=Column(Integer, ForeignKey("lists.id", ondelete="SET NULL"), nullable=True),
    )
    title: str = Field(sa_column=Column(Text, nullable=False))
    planned_minutes: int = Field(
        default=0, sa_column=Column(Integer, nullable=False, default=0, server_default="0")
    )
    spent_minutes: int = Field(
        default=0, sa_column=Column(Integer, nullable=False, default=0, server_default="0")
    )
    status: str = Field(
        default=TaskStatus.todo,
        sa_column=Column(Text, nullable=False, default="todo", server_default="todo"),
    )
    completed_at: datetime | None = Field(
        default=None, sa_column=Column(DateTime(timezone=True), nullable=True)
    )
    created_at: datetime = Field(default_factory=_now, sa_column=_created_at())


class StudyDay(SQLModel, table=True):
    """One row per user per day with any logged study time; the streak is built from these."""

    __tablename__ = "study_days"
    __table_args__ = (
        UniqueConstraint("user_id", "study_date"),
        CheckConstraint("minutes >= 0", name="study_days_minutes_check"),
    )

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(sa_column=_user_fk())
    study_date: date
    minutes: int = Field(
        default=0, sa_column=Column(Integer, nullable=False, default=0, server_default="0")
    )


class GoalColor(StrEnum):
    green = "green"
    blue = "blue"
    yellow = "yellow"
    pink = "pink"
    purple = "purple"


class Goal(SQLModel, table=True):
    __tablename__ = "goals"
    __table_args__ = (
        CheckConstraint("daily_minutes > 0", name="goals_daily_minutes_check"),
        CheckConstraint("weekly_minutes > 0", name="goals_weekly_minutes_check"),
        CheckConstraint(
            "color IN ('green', 'blue', 'yellow', 'pink', 'purple')", name="goals_color_check"
        ),
    )

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(sa_column=_user_fk())
    name: str = Field(sa_column=Column(Text, nullable=False))
    code: str = Field(sa_column=Column(String(3), nullable=False))
    color: str = Field(sa_column=Column(Text, nullable=False))
    daily_minutes: int
    weekly_minutes: int
    # 0 = Monday ... 6 = Sunday. JSON because SQLite (local, tests) has no array type.
    days: list[int] = Field(
        default_factory=lambda: list(range(7)),
        sa_column=Column(JSON, nullable=False, server_default="[0, 1, 2, 3, 4, 5, 6]"),
    )
    created_at: datetime = Field(default_factory=_now, sa_column=_created_at())


class Entry(SQLModel, table=True):
    __tablename__ = "entries"
    __table_args__ = (
        CheckConstraint("minutes BETWEEN 1 AND 600", name="entries_minutes_check"),
        CheckConstraint("length(note) <= 500", name="entries_note_check"),
        Index("entries_user_date", "user_id", "entry_date"),
    )

    id: int | None = Field(default=None, primary_key=True)
    user_id: int = Field(sa_column=_user_fk())
    goal_id: int = Field(
        sa_column=Column(Integer, ForeignKey("goals.id", ondelete="CASCADE"), nullable=False)
    )
    entry_date: date
    minutes: int
    note: str = Field(default="", sa_column=Column(Text, nullable=False, server_default=""))
