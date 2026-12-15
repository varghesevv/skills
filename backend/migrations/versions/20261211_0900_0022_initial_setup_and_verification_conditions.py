"""initial setup and verification conditions

Revision ID: 0022
Revises: 0021

Story S100 (docs/verification.md, "Creating a church" and "What verified means"):

- `initial_setup`: one row while Skills is set up from `initial.json`, holding the hash of the
  one-time setup code until the OWNER completes setup;
- `verification_conditions`: the conditions a verifier ticks before Admit;
- `status_changes.confirmed_conditions`: on an "admit", the wording that was confirmed.
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0022"
down_revision = "0021"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "initial_setup",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("code_hash", sa.Text(), nullable=True),
        sa.Column("code_created_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.CheckConstraint("id = 1", name=op.f("ck_initial_setup_single_row")),
        sa.CheckConstraint(
            "(code_hash IS NULL) = (completed_at IS NOT NULL)",
            name=op.f("ck_initial_setup_code_until_done"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_initial_setup")),
    )
    op.create_table(
        "verification_conditions",
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("wording", sa.Text(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.CheckConstraint(
            "position >= 1", name=op.f("ck_verification_conditions_position_positive")
        ),
        sa.CheckConstraint(
            "length(btrim(wording)) between 1 and 500",
            name=op.f("ck_verification_conditions_wording_length"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_verification_conditions")),
        sa.UniqueConstraint("position", name=op.f("uq_verification_conditions_position")),
    )
    op.add_column(
        "status_changes",
        sa.Column("confirmed_conditions", postgresql.ARRAY(sa.Text()), nullable=True),
    )
    op.create_check_constraint(
        op.f("ck_status_changes_conditions_only_on_admit"),
        "status_changes",
        "confirmed_conditions IS NULL OR kind = 'admit'",
    )


def downgrade() -> None:
    op.drop_constraint(
        op.f("ck_status_changes_conditions_only_on_admit"), "status_changes", type_="check"
    )
    op.drop_column("status_changes", "confirmed_conditions")
    op.drop_table("verification_conditions")
    op.drop_table("initial_setup")
