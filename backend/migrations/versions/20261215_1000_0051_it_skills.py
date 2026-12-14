"""An IT group of skills

Revision ID: 0051
Revises: 0050

Networking becomes IT: Networking, so the people who chose it keep it, and five more IT skills
join it. A name already taken (any case) is left as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0051"
down_revision = "0050"
branch_labels = None
depends_on = None

ADDED = [
    "IT: DevOps",
    "IT: Software dev",
    "IT: Support",
    "IT: Cloud",
    "IT: Cyber security",
]


def _rename(old: str, new: str) -> None:
    op.execute(
        sa.text(
            "UPDATE labels SET label_name = :new WHERE label_type = 'skill' AND label_name = :old"
            " AND NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'skill'"
            " AND lower(label_name) = lower(:new))"
        ).bindparams(old=old, new=new)
    )


def upgrade() -> None:
    _rename("Networking", "IT: Networking")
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
    _rename("IT: Networking", "Networking")
