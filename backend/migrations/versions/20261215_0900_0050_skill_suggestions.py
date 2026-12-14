"""A provider may suggest a missing skill, which waits for the OWNER (decision D-63).

Revision ID: 0050
Revises: 0049
"""

import sqlalchemy as sa
from alembic import op

revision = "0050"
down_revision = "0049"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "skill_suggestions",
        sa.Column("person_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["person_id"],
            ["people.id"],
            name=op.f("fk_skill_suggestions_person_id_people"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_skill_suggestions")),
    )
    op.create_index(
        op.f("ix_skill_suggestions_person_id"), "skill_suggestions", ["person_id"], unique=False
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_skill_suggestions_person_id"), table_name="skill_suggestions")
    op.drop_table("skill_suggestions")
