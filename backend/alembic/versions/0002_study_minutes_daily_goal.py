"""Minutes per study day and a daily goal per user (needed by the dashboard).

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-10
"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("study_days") as batch:
        batch.add_column(sa.Column("minutes", sa.Integer(), nullable=False, server_default="0"))
        batch.create_check_constraint("study_days_minutes_check", "minutes >= 0")
    with op.batch_alter_table("users") as batch:
        batch.add_column(
            sa.Column("daily_goal_minutes", sa.Integer(), nullable=False, server_default="60")
        )
        batch.create_check_constraint(
            "users_daily_goal_minutes_check", "daily_goal_minutes BETWEEN 1 AND 1440"
        )


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_constraint("users_daily_goal_minutes_check", type_="check")
        batch.drop_column("daily_goal_minutes")
    with op.batch_alter_table("study_days") as batch:
        batch.drop_constraint("study_days_minutes_check", type_="check")
        batch.drop_column("minutes")
