"""Car maintenance becomes Mechanic

Revision ID: 0036
Revises: 0035

A shorter name for the skill; the people who chose it keep it. A name already taken is left
as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0036"
down_revision = "0035"
branch_labels = None
depends_on = None


def _rename(old: str, new: str) -> None:
    op.execute(
        sa.text(
            "UPDATE labels SET label_name = :new WHERE label_type = 'skill' AND label_name = :old"
            " AND NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'skill'"
            " AND label_name = :new)"
        ).bindparams(old=old, new=new)
    )


def upgrade() -> None:
    _rename("Car maintenance", "Mechanic")


def downgrade() -> None:
    _rename("Mechanic", "Car maintenance")
