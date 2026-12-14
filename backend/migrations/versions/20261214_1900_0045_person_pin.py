"""A provider may pin roughly where they are based, seen only by them and the leaders above
(decision D-60).

Revision ID: 0045
Revises: 0044
"""

import sqlalchemy as sa
from alembic import op

revision = "0045"
down_revision = "0044"
branch_labels = None
depends_on = None

PIN_CHECK = (
    "(pin_lat IS NULL AND pin_lng IS NULL) OR "
    "(pin_lat BETWEEN -90 AND 90 AND pin_lng BETWEEN -180 AND 180)"
)


def upgrade() -> None:
    op.add_column("people", sa.Column("pin_lat", sa.Float(), nullable=True))
    op.add_column("people", sa.Column("pin_lng", sa.Float(), nullable=True))
    op.create_check_constraint(op.f("ck_people_pin_valid"), "people", PIN_CHECK)


def downgrade() -> None:
    op.drop_constraint(op.f("ck_people_pin_valid"), "people", type_="check")
    op.drop_column("people", "pin_lng")
    op.drop_column("people", "pin_lat")
