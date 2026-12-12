"""no nativity

Revision ID: 0026
Revises: 0025

Nativity is no longer a kind of label: its labels, and every person's choice of one, go, and a
label's type can no longer be nativity.
"""

from alembic import op

revision = "0026"
down_revision = "0025"
branch_labels = None
depends_on = None

TYPES_BEFORE = "('skill', 'language', 'timing', 'nativity', 'skill_level')"
TYPES_AFTER = "('skill', 'language', 'timing', 'skill_level')"
NATIVITY = ["Indian", "Srilankan", "Keralite", "Bangla", "Philippines"]


def upgrade() -> None:
    op.execute(
        "DELETE FROM person_labels WHERE label_id IN "
        "(SELECT id FROM labels WHERE label_type = 'nativity')"
    )
    op.execute("DELETE FROM labels WHERE label_type = 'nativity'")
    op.drop_constraint("label_type_valid", "labels", type_="check")
    op.create_check_constraint("label_type_valid", "labels", f"label_type IN {TYPES_AFTER}")


def downgrade() -> None:
    # The kind comes back with its starting labels; nobody's earlier choices can.
    op.drop_constraint("label_type_valid", "labels", type_="check")
    op.create_check_constraint("label_type_valid", "labels", f"label_type IN {TYPES_BEFORE}")
    names = ", ".join(f"(gen_random_uuid(), '{n}', 'nativity', true)" for n in NATIVITY)
    op.execute(f"INSERT INTO labels (id, label_name, label_type, is_active) VALUES {names}")  # noqa: S608  # fixed names above
