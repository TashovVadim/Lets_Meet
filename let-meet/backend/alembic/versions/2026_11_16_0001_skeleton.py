"""Initial empty revision (skeleton check).

Schema tables will be added in subtask 2.

Revision ID: 0001_skeleton
Revises:
Create Date: 2026-11-16
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = "0001_skeleton"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # No tables yet — schema arrives in subtask 2.
    pass


def downgrade() -> None:
    pass
