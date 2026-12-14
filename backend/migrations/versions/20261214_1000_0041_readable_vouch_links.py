"""Vouch links are kept readable and do not expire.

Revision ID: 0041
Revises: 0040
"""

import sqlalchemy as sa
from alembic import op

revision = "0041"
down_revision = "0040"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("vouch_links", sa.Column("token", sa.String(length=128), nullable=True))
    op.create_unique_constraint(op.f("uq_vouch_links_token"), "vouch_links", ["token"])
    op.alter_column("vouch_links", "expires_at", existing_type=sa.DateTime(), nullable=True)


def downgrade() -> None:
    op.execute("UPDATE vouch_links SET expires_at = now() WHERE expires_at IS NULL")
    op.alter_column("vouch_links", "expires_at", existing_type=sa.DateTime(), nullable=False)
    op.drop_constraint(op.f("uq_vouch_links_token"), "vouch_links", type_="unique")
    op.drop_column("vouch_links", "token")
