"""ratings out of 5

Revision ID: 0029
Revises: 0028

A rating is 1 to 5, not 1 to 10. A rating given out of 10 is halved and rounded up, so 8 becomes 4
and 7 becomes 4; going back doubles it.
"""

from alembic import op

revision = "0029"
down_revision = "0028"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint("rating_range", "ratings", type_="check")
    op.execute("UPDATE ratings SET rating = (rating + 1) / 2")
    op.create_check_constraint("rating_range", "ratings", "rating BETWEEN 1 AND 5")


def downgrade() -> None:
    op.drop_constraint("rating_range", "ratings", type_="check")
    op.execute("UPDATE ratings SET rating = rating * 2")
    op.create_check_constraint("rating_range", "ratings", "rating BETWEEN 1 AND 10")
