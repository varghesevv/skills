"""Every new home group has a public area; a person can ask to be placed in a group.

Revision ID: 0040
Revises: 0039
"""

import sqlalchemy as sa
from alembic import op

revision = "0040"
down_revision = "0039"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("people", sa.Column("placement_area", sa.String(120), nullable=True))
    op.add_column("group_requests", sa.Column("area", sa.String(120), nullable=True))
    op.drop_constraint("group_matches_status", "people", type_="check")
    op.create_check_constraint(
        "group_matches_status",
        "people",
        "(home_group_id IS NULL) = "
        "(status = 'revoked' OR closed_at IS NOT NULL OR placement_area IS NOT NULL)",
    )
    op.create_check_constraint(
        "placement_only_pending",
        "people",
        "placement_area IS NULL OR (status = 'pending' AND closed_at IS NULL)",
    )


def downgrade() -> None:
    op.drop_constraint("placement_only_pending", "people", type_="check")
    op.drop_constraint("group_matches_status", "people", type_="check")
    op.create_check_constraint(
        "group_matches_status",
        "people",
        "(home_group_id IS NULL) = (status = 'revoked' OR closed_at IS NOT NULL)",
    )
    op.drop_column("group_requests", "area")
    op.drop_column("people", "placement_area")
