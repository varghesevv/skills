"""skills start with a capital letter

Revision ID: 0033
Revises: 0032

Every skill's name starts with a capital, and so does each part after "group: " ("Real estate:
Renting"). AC is written in capitals. A name already taken is left as it is.
"""

import sqlalchemy as sa
from alembic import op

revision = "0033"
down_revision = "0032"
branch_labels = None
depends_on = None

RENAMES = [
    ("plumbing", "Plumbing"),
    ("electrical", "Electrical"),
    ("networking", "Networking"),
    ("patientcare", "Patientcare"),
    ("assistance", "Assistance"),
    ("ac servicing", "AC servicing"),
    ("cleaning", "Cleaning"),
    ("childcare", "Childcare"),
    ("tutoring", "Tutoring"),
    ("driving", "Driving"),
    ("accounting", "Accounting"),
    ("moving", "Moving"),
    ("real estate: off-plan", "Real estate: Off-plan"),
    ("real estate: renting", "Real estate: Renting"),
    ("real estate: buying", "Real estate: Buying"),
]


def _rename(old: str, new: str) -> None:
    op.execute(
        sa.text(
            "UPDATE labels SET label_name = :new WHERE label_type = 'skill' AND label_name = :old"
            " AND NOT EXISTS (SELECT 1 FROM labels WHERE label_type = 'skill'"
            " AND label_name = :new)"
        ).bindparams(old=old, new=new)
    )


def upgrade() -> None:
    for old, new in RENAMES:
        _rename(old, new)


def downgrade() -> None:
    for old, new in RENAMES:
        _rename(new, old)
