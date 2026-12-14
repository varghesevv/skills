"""A home offer gives its weekdays and a time window, not one meeting time (decision D-58).

Revision ID: 0043
Revises: 0042
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0043"
down_revision = "0042"
branch_labels = None
depends_on = None

DAYS = "ARRAY['monday','tuesday','wednesday','thursday','friday','saturday','sunday']"


def upgrade() -> None:
    op.add_column(
        "home_offers", sa.Column("days", postgresql.ARRAY(sa.String(length=9)), nullable=True)
    )
    op.add_column("home_offers", sa.Column("free_starts", sa.Time(), nullable=True))
    op.add_column("home_offers", sa.Column("free_ends", sa.Time(), nullable=True))
    op.execute(
        "UPDATE home_offers SET days = ARRAY[meeting_day], free_starts = meeting_starts, "
        "free_ends = meeting_ends"
    )
    op.alter_column("home_offers", "days", nullable=False)
    op.alter_column("home_offers", "free_starts", nullable=False)
    op.alter_column("home_offers", "free_ends", nullable=False)
    op.drop_constraint(op.f("ck_home_offers_has_slot"), "home_offers", type_="check")
    op.drop_constraint(op.f("ck_home_offers_meeting_valid"), "home_offers", type_="check")
    op.drop_column("home_offers", "meeting_day")
    op.drop_column("home_offers", "meeting_starts")
    op.drop_column("home_offers", "meeting_ends")
    op.create_check_constraint(
        op.f("ck_home_offers_days_valid"),
        "home_offers",
        f"cardinality(days) >= 1 AND days <@ {DAYS}::varchar[]",
    )
    op.create_check_constraint(
        op.f("ck_home_offers_window_valid"), "home_offers", "free_ends > free_starts"
    )


def downgrade() -> None:
    op.add_column("home_offers", sa.Column("meeting_day", sa.String(length=9), nullable=True))
    op.add_column("home_offers", sa.Column("meeting_starts", sa.Time(), nullable=True))
    op.add_column("home_offers", sa.Column("meeting_ends", sa.Time(), nullable=True))
    op.execute(
        "UPDATE home_offers SET meeting_day = days[1], meeting_starts = free_starts, "
        "meeting_ends = free_ends"
    )
    op.drop_constraint(op.f("ck_home_offers_days_valid"), "home_offers", type_="check")
    op.drop_constraint(op.f("ck_home_offers_window_valid"), "home_offers", type_="check")
    op.drop_column("home_offers", "days")
    op.drop_column("home_offers", "free_starts")
    op.drop_column("home_offers", "free_ends")
    op.create_check_constraint(
        op.f("ck_home_offers_has_slot"), "home_offers", "meeting_day IS NOT NULL"
    )
