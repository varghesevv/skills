"""AI joins the IT group of skills

Revision ID: 0054
Revises: 0053

IT: AI is added, unless a skill of that name (any case) already exists.
"""

import sqlalchemy as sa
from alembic import op

revision = "0054"
down_revision = "0053"
branch_labels = None
depends_on = None

NAME = "IT: AI"


def upgrade() -> None:
    op.execute(
        sa.text(
            "INSERT INTO labels (label_name, label_type) SELECT :name, 'skill'"
            " WHERE NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'skill'"
            " AND lower(label_name) = lower(:name))"
        ).bindparams(name=NAME)
    )


def downgrade() -> None:
    # The skill goes only if no provider chose it.
    op.execute(
        sa.text(
            "DELETE FROM labels l WHERE l.label_type = 'skill' AND l.label_name = :name"
            " AND NOT EXISTS (SELECT 1 FROM person_labels p WHERE p.label_id = l.id)"
        ).bindparams(name=NAME)
    )
