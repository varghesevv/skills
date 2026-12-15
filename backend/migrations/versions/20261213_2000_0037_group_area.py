"""A public area for each home group

Revision ID: 0037
Revises: 0036

A few words on where a group meets ("Al Barsha, Thursday evenings"), shown to anyone choosing a
group. The exact location stays for its members (docs/verification.md, "Home group leaders").
"""

import sqlalchemy as sa
from alembic import op

revision = "0037"
down_revision = "0036"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("home_groups", sa.Column("area", sa.String(120), nullable=True))


def downgrade() -> None:
    op.drop_column("home_groups", "area")
