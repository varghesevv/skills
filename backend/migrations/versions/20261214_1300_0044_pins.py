"""Home groups, home offers and leader offers may have a pin on a map (decision D-59).

Revision ID: 0044
Revises: 0043
"""

import sqlalchemy as sa
from alembic import op

revision = "0044"
down_revision = "0043"
branch_labels = None
depends_on = None

TABLES = ("home_groups", "home_offers", "leader_offers")
PIN_CHECK = (
    "(pin_lat IS NULL AND pin_lng IS NULL) OR "
    "(pin_lat BETWEEN -90 AND 90 AND pin_lng BETWEEN -180 AND 180)"
)


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("pin_lat", sa.Float(), nullable=True))
        op.add_column(table, sa.Column("pin_lng", sa.Float(), nullable=True))
        op.create_check_constraint(op.f(f"ck_{table}_pin_valid"), table, PIN_CHECK)


def downgrade() -> None:
    for table in TABLES:
        op.drop_constraint(op.f(f"ck_{table}_pin_valid"), table, type_="check")
        op.drop_column(table, "pin_lng")
        op.drop_column(table, "pin_lat")
