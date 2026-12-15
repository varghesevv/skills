"""real estate skills: off-plan, renting, buying

Revision ID: 0032
Revises: 0031

Three skills named "real estate: ..." so the apps show them together under a real estate
heading, each with its own tick. A skill that already exists (any case) is left as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0032"
down_revision = "0031"
branch_labels = None
depends_on = None

ADDED = ["real estate: off-plan", "real estate: renting", "real estate: buying"]


def upgrade() -> None:
    for name in ADDED:
        op.execute(
            sa.text(
                "INSERT INTO labels (label_name, label_type) SELECT :name, 'skill'"
                " WHERE NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'skill'"
                " AND lower(label_name) = lower(:name))"
            ).bindparams(name=name)
        )


def downgrade() -> None:
    # A skill goes only if no provider chose it.
    for name in ADDED:
        op.execute(
            sa.text(
                "DELETE FROM labels l WHERE l.label_type = 'skill' AND l.label_name = :name"
                " AND NOT EXISTS (SELECT 1 FROM person_labels p WHERE p.label_id = l.id)"
            ).bindparams(name=name)
        )
