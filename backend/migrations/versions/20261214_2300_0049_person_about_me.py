"""A provider may write a few words about themselves, which searchers see (decision D-62).

Revision ID: 0049
Revises: 0048
"""

import sqlalchemy as sa
from alembic import op

revision = "0049"
down_revision = "0048"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("people", sa.Column("about_me", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("people", "about_me")
