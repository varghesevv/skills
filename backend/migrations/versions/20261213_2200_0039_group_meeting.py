"""When each home group meets

Revision ID: 0039
Revises: 0038

A day of the week with a start and a finish time, on each home group and on each request to start
one (it becomes the group's). Public: everyone choosing a group sees it. Groups from before have
none until their leader sets it.
"""

import sqlalchemy as sa
from alembic import op

# As app/models/meeting.py had it when written: all three or none, a real day, finish after start.
MEETING_CHECK = (
    "(meeting_day IS NULL AND meeting_starts IS NULL AND meeting_ends IS NULL) OR "
    "(meeting_day IN ('monday','tuesday','wednesday','thursday','friday','saturday','sunday') "
    "AND meeting_starts IS NOT NULL AND meeting_ends IS NOT NULL "
    "AND meeting_ends > meeting_starts)"
)

revision = "0039"
down_revision = "0038"
branch_labels = None
depends_on = None

TABLES = ("home_groups", "group_requests")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("meeting_day", sa.String(9), nullable=True))
        op.add_column(table, sa.Column("meeting_starts", sa.Time(), nullable=True))
        op.add_column(table, sa.Column("meeting_ends", sa.Time(), nullable=True))
        op.create_check_constraint("meeting_valid", table, MEETING_CHECK)


def downgrade() -> None:
    for table in reversed(TABLES):
        op.drop_constraint("meeting_valid", table, type_="check")
        for column in ("meeting_ends", "meeting_starts", "meeting_day"):
            op.drop_column(table, column)
