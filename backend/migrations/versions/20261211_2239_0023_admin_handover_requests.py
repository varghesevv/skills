"""admin handover requests

Revision ID: 0023
Revises: 0022

An ADMIN asks the OWNER to let them hand over, naming the new ADMIN and, if they lead a group with
others in it, its new leader; the OWNER accepts or declines (docs/verification.md, "Succession").
"""

import sqlalchemy as sa
from alembic import op

revision = "0023"
down_revision = "0022"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "admin_handover_requests",
        sa.Column("admin_id", sa.Uuid(), nullable=False),
        sa.Column("church_id", sa.Uuid(), nullable=False),
        sa.Column("new_admin_id", sa.Uuid(), nullable=False),
        sa.Column("successor_leader_id", sa.Uuid(), nullable=True),
        sa.Column(
            "former_admin_status", sa.String(length=20), server_default="provider", nullable=False
        ),
        sa.Column("reason", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("outcome", sa.String(length=20), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.CheckConstraint(
            "former_admin_status IN ('provider', 'searcher')",
            name=op.f("ck_admin_handover_requests_former_admin_status_valid"),
        ),
        sa.CheckConstraint(
            "outcome IS NULL OR outcome IN ('accepted', 'declined', 'withdrawn')",
            name=op.f("ck_admin_handover_requests_outcome_valid"),
        ),
        sa.CheckConstraint(
            "(outcome IS NULL) = (decided_at IS NULL)",
            name=op.f("ck_admin_handover_requests_decided_with_outcome"),
        ),
        sa.CheckConstraint(
            "admin_id <> new_admin_id", name=op.f("ck_admin_handover_requests_different_people")
        ),
        sa.CheckConstraint(
            "reason IS NULL OR char_length(reason) <= 500",
            name=op.f("ck_admin_handover_requests_reason_length"),
        ),
        sa.ForeignKeyConstraint(
            ["admin_id"], ["people.id"], name=op.f("fk_admin_handover_requests_admin_id_people")
        ),
        sa.ForeignKeyConstraint(
            ["church_id"],
            ["churches.id"],
            name=op.f("fk_admin_handover_requests_church_id_churches"),
        ),
        sa.ForeignKeyConstraint(
            ["new_admin_id"],
            ["people.id"],
            name=op.f("fk_admin_handover_requests_new_admin_id_people"),
        ),
        sa.ForeignKeyConstraint(
            ["successor_leader_id"],
            ["people.id"],
            name=op.f("fk_admin_handover_requests_successor_leader_id_people"),
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_admin_handover_requests")),
    )
    op.create_index(
        op.f("ix_admin_handover_requests_church_id"),
        "admin_handover_requests",
        ["church_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_admin_handover_requests_new_admin_id"),
        "admin_handover_requests",
        ["new_admin_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_admin_handover_requests_successor_leader_id"),
        "admin_handover_requests",
        ["successor_leader_id"],
        unique=False,
    )
    op.create_index(
        "uq_admin_handover_requests_one_open",
        "admin_handover_requests",
        ["admin_id"],
        unique=True,
        postgresql_where=sa.text("outcome IS NULL"),
    )


def downgrade() -> None:
    op.drop_index(
        "uq_admin_handover_requests_one_open",
        table_name="admin_handover_requests",
        postgresql_where=sa.text("outcome IS NULL"),
    )
    op.drop_index(
        op.f("ix_admin_handover_requests_successor_leader_id"), table_name="admin_handover_requests"
    )
    op.drop_index(
        op.f("ix_admin_handover_requests_new_admin_id"), table_name="admin_handover_requests"
    )
    op.drop_index(
        op.f("ix_admin_handover_requests_church_id"), table_name="admin_handover_requests"
    )
    op.drop_table("admin_handover_requests")
