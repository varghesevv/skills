"""skill levels: Standard, High, Expert

Revision ID: 0030
Revises: 0029

The skill levels were "basic", "50%" and "80%". They become Standard, High and Expert; the
people who chose a level keep it under its new name. A name already taken is left as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0030"
down_revision = "0029"
branch_labels = None
depends_on = None

RENAMES = [
    ("basic", "Standard"),
    ("50%", "High"),
    ("80%", "Expert"),
]


def _rename(old: str, new: str) -> None:
    op.execute(
        sa.text(
            "UPDATE labels SET label_name = :new WHERE label_type = 'skill_level'"
            " AND label_name = :old AND NOT EXISTS (SELECT 1 FROM labels"
            " WHERE label_type = 'skill_level' AND label_name = :new)"
        ).bindparams(old=old, new=new)
    )


def upgrade() -> None:
    for old, new in RENAMES:
        _rename(old, new)


def downgrade() -> None:
    for old, new in RENAMES:
        _rename(new, old)
