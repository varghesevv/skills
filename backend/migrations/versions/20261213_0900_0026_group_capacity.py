"""group capacity

Revision ID: 0026
Revises: 0025

A home group holds at most `capacity` people, its leader and applicants included; a request to
start one gives it (docs/verification.md, "Home group leaders", step 6). Groups started before
have none: no limit.
"""

import sqlalchemy as sa
from alembic import op

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("home_groups", sa.Column("capacity", sa.Integer(), nullable=True))
    op.create_check_constraint(
        "capacity_range", "home_groups", "capacity IS NULL OR capacity BETWEEN 1 AND 1000"
    )
    op.add_column("group_requests", sa.Column("capacity", sa.Integer(), nullable=True))
    op.create_check_constraint(
        "capacity_range", "group_requests", "capacity IS NULL OR capacity BETWEEN 1 AND 1000"
    )


def downgrade() -> None:
    op.drop_constraint("capacity_range", "group_requests", type_="check")
    op.drop_column("group_requests", "capacity")
    op.drop_constraint("capacity_range", "home_groups", type_="check")
    op.drop_column("home_groups", "capacity")
