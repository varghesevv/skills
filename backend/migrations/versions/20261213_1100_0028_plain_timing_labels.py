"""timing labels in plain words

Revision ID: 0028
Revises: 0027

The timing labels were hour ranges a searcher could not read ("08-06" was never settled, open
question Q2). They become plain words, and Weekends is added. A label already renamed by the
OWNER is left as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0028"
down_revision = "0027"
branch_labels = None
depends_on = None

RENAMES = [
    ("06-12", "Mornings"),
    ("08-06", "Office hours"),
    ("20-24", "Evenings"),
    ("24h", "Any time"),
]
ADDED = "Weekends"


def _rename(old: str, new: str) -> None:
    op.execute(
        sa.text(
            "UPDATE labels SET label_name = :new WHERE label_type = 'timing' AND label_name = :old"
            " AND NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'timing'"
            " AND label_name = :new)"
        ).bindparams(old=old, new=new)
    )


def upgrade() -> None:
    for old, new in RENAMES:
        _rename(old, new)
    op.execute(
        sa.text(
            "INSERT INTO labels (label_name, label_type)"
            " SELECT :name, 'timing' WHERE NOT EXISTS"
            " (SELECT 1 FROM labels WHERE label_type = 'timing' AND label_name = :name)"
        ).bindparams(name=ADDED)
    )


def downgrade() -> None:
    # Weekends goes only if nobody chose it.
    op.execute(
        sa.text(
            "DELETE FROM labels l WHERE l.label_type = 'timing' AND l.label_name = :name"
            " AND NOT EXISTS (SELECT 1 FROM person_labels p WHERE p.label_id = l.id)"
        ).bindparams(name=ADDED)
    )
    for old, new in RENAMES:
        _rename(new, old)
