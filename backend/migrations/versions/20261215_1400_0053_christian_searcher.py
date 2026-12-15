"""Christian searchers (D-67)

Revision ID: 0053
Revises: 0052

A searcher whose leader confirmed the provider conditions (such as a credible testimony) is a
Christian searcher, who vouches and leads like a provider. PROVIDER and above have it too, so
that someone who steps down to searcher stays a Christian searcher. The person keeps it in
`testimony_confirmed`, and the history records the confirmation as a "testimony" change.
"""

import sqlalchemy as sa
from alembic import op

revision = "0053"
down_revision = "0052"
branch_labels = None
depends_on = None

OLD_KINDS = (
    "kind IN ('signup', 'admit', 'appoint', 'step-down', 'revoke', "
    "'reinstate', 'reconfirm', 'handover', 'operator')"
)
NEW_KINDS = (
    "kind IN ('signup', 'admit', 'appoint', 'step-down', 'revoke', "
    "'reinstate', 'reconfirm', 'testimony', 'handover', 'operator')"
)


def upgrade() -> None:
    op.add_column(
        "people",
        sa.Column("testimony_confirmed", sa.Boolean(), server_default=sa.false(), nullable=False),
    )
    # PROVIDER and above meet the provider conditions, and keep them if they step down (D-67).
    op.execute(
        "UPDATE people SET testimony_confirmed = true "
        "WHERE status IN ('provider', 'verifier', 'admin', 'owner')"
    )
    op.drop_constraint(op.f("ck_status_changes_kind_valid"), "status_changes", type_="check")
    op.create_check_constraint(op.f("ck_status_changes_kind_valid"), "status_changes", NEW_KINDS)
    op.drop_constraint(
        op.f("ck_status_changes_conditions_only_on_admit"), "status_changes", type_="check"
    )
    op.create_check_constraint(
        op.f("ck_status_changes_conditions_only_on_admit"),
        "status_changes",
        "confirmed_conditions IS NULL OR kind IN ('admit', 'testimony')",
    )


def downgrade() -> None:
    op.execute("DELETE FROM status_changes WHERE kind = 'testimony'")
    op.drop_constraint(
        op.f("ck_status_changes_conditions_only_on_admit"), "status_changes", type_="check"
    )
    op.create_check_constraint(
        op.f("ck_status_changes_conditions_only_on_admit"),
        "status_changes",
        "confirmed_conditions IS NULL OR kind = 'admit'",
    )
    op.drop_constraint(op.f("ck_status_changes_kind_valid"), "status_changes", type_="check")
    op.create_check_constraint(op.f("ck_status_changes_kind_valid"), "status_changes", OLD_KINDS)
    op.drop_column("people", "testimony_confirmed")
