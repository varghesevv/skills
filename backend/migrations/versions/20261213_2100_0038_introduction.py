"""Applicants introduce themselves

Revision ID: 0038
Revises: 0037

When someone joins they introduce themselves to the leader of the group they chose. Only those
who may admit them see it (docs/verification.md, "Joining").
"""

import sqlalchemy as sa
from alembic import op

revision = "0038"
down_revision = "0037"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("people", sa.Column("introduction", sa.String(2000), nullable=True))


def downgrade() -> None:
    op.drop_column("people", "introduction")
