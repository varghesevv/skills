"""A provider may say how far they will travel for work, in kilometres.

Revision ID: 0046
Revises: 0045
"""

import sqlalchemy as sa
from alembic import op

revision = "0046"
down_revision = "0045"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("people", sa.Column("travel_radius_km", sa.Integer(), nullable=True))
    op.create_check_constraint(
        op.f("ck_people_travel_radius_range"),
        "people",
        "travel_radius_km IS NULL OR travel_radius_km BETWEEN 1 AND 500",
    )


def downgrade() -> None:
    op.drop_constraint(op.f("ck_people_travel_radius_range"), "people", type_="check")
    op.drop_column("people", "travel_radius_km")
