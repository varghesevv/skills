"""home group location

Revision ID: 0024
Revises: 0023

Where a home group meets: an address, place name or Google Maps link, seen only by its members,
its leader, the church's ADMIN and the OWNER (docs/verification.md, "Home group leaders").
"""

import sqlalchemy as sa
from alembic import op

revision = "0024"
down_revision = "0023"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("home_groups", sa.Column("location", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("home_groups", "location")
