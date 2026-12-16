"""accounts, admin flags, and synced saved runs

Revision ID: 0002_accounts_runs
Revises: 0001_initial
Create Date: 2026-12-16

Existing admin_users rows were all administrators under the old model, so
the new is_admin flag backfills to true for them; accounts created later
default to false through the ORM. The saved_runs table carries the exact
JSON record the browser keeps, keyed by (user, run id).
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql


revision: str = "0002_accounts_runs"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # server_default true backfills every existing row as an admin.
    op.add_column(
        "admin_users",
        sa.Column("is_admin", sa.Boolean(), server_default=sa.text("true"), nullable=False),
    )
    op.alter_column("admin_users", "is_admin", server_default=sa.text("false"))

    op.create_table(
        "saved_runs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("run_id", sa.String(length=128), nullable=False),
        sa.Column("record", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["admin_users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id", "run_id", name="uq_saved_runs_user_run"),
    )
    op.create_index("ix_saved_runs_user_id", "saved_runs", ["user_id"], unique=False)
    op.create_index("ix_saved_runs_run_id", "saved_runs", ["run_id"], unique=False)


def downgrade() -> None:
    op.drop_table("saved_runs")
    op.drop_column("admin_users", "is_admin")
