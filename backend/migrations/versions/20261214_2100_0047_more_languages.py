"""Arabic, French and Russian as languages

Revision ID: 0047
Revises: 0046

Adds Arabic, French and Russian to the languages seeded at the start (English, Hindi,
Tamil). A language that already exists (any case) is left as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0047"
down_revision = "0046"
branch_labels = None
depends_on = None

ADDED = ["Arabic", "French", "Russian"]


def upgrade() -> None:
    for name in ADDED:
        op.execute(
            sa.text(
                "INSERT INTO labels (label_name, label_type) SELECT :name, 'language'"
                " WHERE NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'language'"
                " AND lower(label_name) = lower(:name))"
            ).bindparams(name=name)
        )


def downgrade() -> None:
    # A language goes only if nobody chose it.
    for name in ADDED:
        op.execute(
            sa.text(
                "DELETE FROM labels l WHERE l.label_type = 'language' AND l.label_name = :name"
                " AND NOT EXISTS (SELECT 1 FROM person_labels p WHERE p.label_id = l.id)"
            ).bindparams(name=name)
        )
