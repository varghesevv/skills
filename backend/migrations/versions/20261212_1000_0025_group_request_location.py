"""group request location

Revision ID: 0025
Revises: 0024

A request to start a home group gives where it will meet; approving it sets the group's location
(docs/verification.md, "Home group leaders").
"""

import sqlalchemy as sa
from alembic import op

revision = "0025"
down_revision = "0024"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("group_requests", sa.Column("location", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("group_requests", "location")
