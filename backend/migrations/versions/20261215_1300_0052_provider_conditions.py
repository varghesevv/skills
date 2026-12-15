"""Searcher and provider conditions (D-66)

Revision ID: 0052
Revises: 0051

The verification conditions become two lists: the searcher conditions, for everyone admitted, and
the provider conditions, the extra ones for PROVIDER and above. The conditions already there were
required of everyone, so they become searcher conditions.
"""

import sqlalchemy as sa
from alembic import op

revision = "0052"
down_revision = "0051"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "verification_conditions",
        sa.Column("applies_to", sa.String(length=10), server_default="searcher", nullable=False),
    )
    op.create_check_constraint(
        op.f("ck_verification_conditions_applies_to_valid"),
        "verification_conditions",
        "applies_to IN ('searcher', 'provider')",
    )
    op.drop_constraint(
        op.f("uq_verification_conditions_position"), "verification_conditions", type_="unique"
    )
    op.create_unique_constraint(
        op.f("uq_verification_conditions_applies_to"),
        "verification_conditions",
        ["applies_to", "position"],
    )


def downgrade() -> None:
    # The provider conditions follow the searcher ones in a single list again.
    op.execute(
        "UPDATE verification_conditions SET position = position + "
        "(SELECT count(*) FROM verification_conditions WHERE applies_to = 'searcher') "
        "WHERE applies_to = 'provider'"
    )
    op.drop_constraint(
        op.f("uq_verification_conditions_applies_to"),
        "verification_conditions",
        type_="unique",
    )
    op.create_unique_constraint(
        op.f("uq_verification_conditions_position"), "verification_conditions", ["position"]
    )
    op.drop_constraint(
        op.f("ck_verification_conditions_applies_to_valid"),
        "verification_conditions",
        type_="check",
    )
    op.drop_column("verification_conditions", "applies_to")
