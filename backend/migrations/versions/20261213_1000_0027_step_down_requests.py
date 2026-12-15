"""step-down requests

Revision ID: 0027
Revises: 0026

A VERIFIER asks the ADMIN to appoint who leads their group from now on; the ADMIN (or the OWNER)
appoints a successor or declines, and the VERIFIER can withdraw it (docs/verification.md,
"Succession", point 5).
"""

import sqlalchemy as sa
from alembic import op

revision = "0027"
down_revision = "0026"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "step_down_requests",
        sa.Column("leader_id", sa.Uuid(), nullable=False),
        sa.Column("home_group_id", sa.Uuid(), nullable=False),
        sa.Column("church_id", sa.Uuid(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("decided_by_id", sa.Uuid(), nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("outcome", sa.String(length=20), nullable=True),
        sa.Column("successor_id", sa.Uuid(), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.CheckConstraint(
            "outcome IS NULL OR outcome IN ('appointed', 'declined', 'withdrawn')",
            name=op.f("ck_step_down_requests_outcome_valid"),
        ),
        sa.CheckConstraint(
            "(outcome IS NULL) = (decided_at IS NULL)",
            name=op.f("ck_step_down_requests_decided_with_outcome"),
        ),
        sa.CheckConstraint(
            "(outcome = 'appointed') = (successor_id IS NOT NULL)",
            name=op.f("ck_step_down_requests_successor_when_appointed"),
        ),
        sa.CheckConstraint(
            "reason IS NULL OR char_length(reason) <= 500",
            name=op.f("ck_step_down_requests_reason_length"),
        ),
        sa.ForeignKeyConstraint(
            ["leader_id"], ["people.id"], name=op.f("fk_step_down_requests_leader_id_people")
        ),
        sa.ForeignKeyConstraint(
            ["home_group_id"],
            ["home_groups.id"],
            name=op.f("fk_step_down_requests_home_group_id_home_groups"),
        ),
        sa.ForeignKeyConstraint(
            ["church_id"], ["churches.id"], name=op.f("fk_step_down_requests_church_id_churches")
        ),
        sa.ForeignKeyConstraint(
            ["decided_by_id"],
            ["people.id"],
            name=op.f("fk_step_down_requests_decided_by_id_people"),
        ),
        sa.ForeignKeyConstraint(
            ["successor_id"], ["people.id"], name=op.f("fk_step_down_requests_successor_id_people")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_step_down_requests")),
    )
    op.create_index(
        op.f("ix_step_down_requests_church_id"), "step_down_requests", ["church_id"], unique=False
    )
    op.create_index(
        op.f("ix_step_down_requests_home_group_id"),
        "step_down_requests",
        ["home_group_id"],
        unique=False,
    )
    op.create_index(
        "uq_step_down_requests_one_open",
        "step_down_requests",
        ["leader_id"],
        unique=True,
        postgresql_where=sa.text("outcome IS NULL"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_step_down_requests_one_open",
        table_name="step_down_requests",
        postgresql_where=sa.text("outcome IS NULL"),
    )
    op.drop_index(op.f("ix_step_down_requests_home_group_id"), table_name="step_down_requests")
    op.drop_index(op.f("ix_step_down_requests_church_id"), table_name="step_down_requests")
    op.drop_table("step_down_requests")
