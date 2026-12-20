"""Add hashed_password to users (JWT auth).

Revision ID: 0003_auth
Revises: 0002_schema
Create Date: 2026-11-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "0003_auth"
down_revision: Union[str, None] = "0002_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # batch_alter_table recreates the table on SQLite and uses plain
    # ALTER TABLE on PostgreSQL — portable in both cases.
    with op.batch_alter_table("users") as batch:
        batch.add_column(sa.Column("hashed_password", sa.String(length=255), nullable=False))


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.drop_column("users", "hashed_password")
