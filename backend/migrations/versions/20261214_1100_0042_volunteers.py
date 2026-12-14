"""Volunteer leaders and volunteer homes, and a host status beside the status (decision D-57).

Revision ID: 0042
Revises: 0041
"""

import sqlalchemy as sa
from alembic import op

revision = "0042"
down_revision = "0041"
branch_labels = None
depends_on = None

# As app/models/meeting.py: all three or none, a real day, and the finish after the start.
MEETING_CHECK = (
    "(meeting_day IS NULL AND meeting_starts IS NULL AND meeting_ends IS NULL) OR "
    "(meeting_day IN ('monday','tuesday','wednesday','thursday','friday','saturday','sunday') "
    "AND meeting_starts IS NOT NULL AND meeting_ends IS NOT NULL "
    "AND meeting_ends > meeting_starts)"
)


def upgrade() -> None:
    op.create_table(
        "home_offers",
        sa.Column("host_id", sa.Uuid(), nullable=False),
        sa.Column("church_id", sa.Uuid(), nullable=False),
        sa.Column("location", sa.String(length=500), nullable=False),
        sa.Column("area", sa.String(length=120), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column("group_id", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("withdrawn_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("meeting_day", sa.String(length=9), nullable=True),
        sa.Column("meeting_starts", sa.Time(), nullable=True),
        sa.Column("meeting_ends", sa.Time(), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.CheckConstraint(
            MEETING_CHECK,
            name=op.f("ck_home_offers_meeting_valid"),
        ),
        sa.CheckConstraint(
            "capacity BETWEEN 1 AND 1000", name=op.f("ck_home_offers_capacity_range")
        ),
        sa.CheckConstraint("meeting_day IS NOT NULL", name=op.f("ck_home_offers_has_slot")),
        sa.ForeignKeyConstraint(
            ["church_id"], ["churches.id"], name=op.f("fk_home_offers_church_id_churches")
        ),
        sa.ForeignKeyConstraint(
            ["group_id"], ["home_groups.id"], name=op.f("fk_home_offers_group_id_home_groups")
        ),
        sa.ForeignKeyConstraint(
            ["host_id"], ["people.id"], name=op.f("fk_home_offers_host_id_people")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_home_offers")),
    )
    op.create_index(op.f("ix_home_offers_church_id"), "home_offers", ["church_id"], unique=False)
    op.create_index(op.f("ix_home_offers_group_id"), "home_offers", ["group_id"], unique=False)
    op.create_index(op.f("ix_home_offers_host_id"), "home_offers", ["host_id"], unique=False)
    op.create_table(
        "leader_offers",
        sa.Column("person_id", sa.Uuid(), nullable=False),
        sa.Column("church_id", sa.Uuid(), nullable=False),
        sa.Column("area", sa.String(length=120), nullable=False),
        sa.Column("travel_km", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("closed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("group_id", sa.Uuid(), nullable=True),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.CheckConstraint(
            "group_id IS NULL OR closed_at IS NOT NULL",
            name=op.f("ck_leader_offers_paired_is_closed"),
        ),
        sa.CheckConstraint(
            "travel_km BETWEEN 1 AND 100", name=op.f("ck_leader_offers_travel_range")
        ),
        sa.ForeignKeyConstraint(
            ["church_id"], ["churches.id"], name=op.f("fk_leader_offers_church_id_churches")
        ),
        sa.ForeignKeyConstraint(
            ["group_id"], ["home_groups.id"], name=op.f("fk_leader_offers_group_id_home_groups")
        ),
        sa.ForeignKeyConstraint(
            ["person_id"], ["people.id"], name=op.f("fk_leader_offers_person_id_people")
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_leader_offers")),
    )
    op.create_index(
        op.f("ix_leader_offers_church_id"), "leader_offers", ["church_id"], unique=False
    )
    op.create_index(op.f("ix_leader_offers_group_id"), "leader_offers", ["group_id"], unique=False)
    op.create_index(
        "uq_leader_offers_one_open",
        "leader_offers",
        ["person_id"],
        unique=True,
        postgresql_where=sa.text("closed_at IS NULL"),
    )
    op.create_table(
        "leader_offer_slots",
        sa.Column("offer_id", sa.Uuid(), nullable=False),
        sa.Column("day", sa.String(length=9), nullable=False),
        sa.Column("starts", sa.Time(), nullable=False),
        sa.Column("ends", sa.Time(), nullable=False),
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.CheckConstraint(
            "day IN ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')",
            name=op.f("ck_leader_offer_slots_day_valid"),
        ),
        sa.CheckConstraint("ends > starts", name=op.f("ck_leader_offer_slots_ends_after_starts")),
        sa.ForeignKeyConstraint(
            ["offer_id"],
            ["leader_offers.id"],
            name=op.f("fk_leader_offer_slots_offer_id_leader_offers"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_leader_offer_slots")),
    )
    op.create_index(
        op.f("ix_leader_offer_slots_offer_id"), "leader_offer_slots", ["offer_id"], unique=False
    )
    op.add_column("home_groups", sa.Column("host_id", sa.Uuid(), nullable=True))
    op.create_index(op.f("ix_home_groups_host_id"), "home_groups", ["host_id"], unique=False)
    op.create_foreign_key(
        "fk_home_groups_host_id_people", "home_groups", "people", ["host_id"], ["id"]
    )
    op.add_column(
        "people",
        sa.Column("host_status", sa.String(length=20), server_default="none", nullable=False),
    )
    op.create_check_constraint(
        op.f("ck_people_host_status_valid"),
        "people",
        "host_status IN ('none', 'pending_host', 'host')",
    )


def downgrade() -> None:
    op.drop_constraint(op.f("ck_people_host_status_valid"), "people", type_="check")
    op.drop_column("people", "host_status")
    op.drop_constraint("fk_home_groups_host_id_people", "home_groups", type_="foreignkey")
    op.drop_index(op.f("ix_home_groups_host_id"), table_name="home_groups")
    op.drop_column("home_groups", "host_id")
    op.drop_index(op.f("ix_leader_offer_slots_offer_id"), table_name="leader_offer_slots")
    op.drop_table("leader_offer_slots")
    op.drop_index(
        "uq_leader_offers_one_open",
        table_name="leader_offers",
        postgresql_where=sa.text("closed_at IS NULL"),
    )
    op.drop_index(op.f("ix_leader_offers_group_id"), table_name="leader_offers")
    op.drop_index(op.f("ix_leader_offers_church_id"), table_name="leader_offers")
    op.drop_table("leader_offers")
    op.drop_index(op.f("ix_home_offers_host_id"), table_name="home_offers")
    op.drop_index(op.f("ix_home_offers_group_id"), table_name="home_offers")
    op.drop_index(op.f("ix_home_offers_church_id"), table_name="home_offers")
    op.drop_table("home_offers")
