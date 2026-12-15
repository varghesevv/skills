"""The church trust model: churches, home groups and the people in them.

Rules the columns and constraints here carry (see docs/specification/03-data-model.md and
docs/verification.md): exactly one open OWNER, one ADMIN per open church, one leader per open
home group, every open non-revoked person in a home group of their own church. The "exactly one"
rules that must only hold at the end of a transaction are deferrable exclusion constraints and
constraint triggers created by migration 0007 (Alembic does not model those).
"""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    false,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, validates

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import HOST_STATUSES, REQUESTED_STATUSES, STATUS_RANK, STATUSES, sql_in
from app.models.meeting import MeetingColumns, meeting_constraint
from app.models.pin import PinColumns, pin_constraint


class Church(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "churches"

    name: Mapped[str] = mapped_column(String(200))
    # The ADMIN, or the OWNER in the OWNER's own church. Checked at commit (circular reference).
    admin_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("people.id", deferrable=True, initially="DEFERRED", use_alter=True)
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    closed_at: Mapped[datetime | None] = mapped_column()

    __table_args__ = (
        Index(
            "uq_churches_open_name",
            text("lower(name)"),
            unique=True,
            postgresql_where=text("closed_at IS NULL"),
        ),
    )


class HomeGroup(MeetingColumns, PinColumns, UUIDPrimaryKeyMixin, Base):
    __tablename__ = "home_groups"

    church_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("churches.id"))
    name: Mapped[str] = mapped_column(String(200))
    # Always set while the group is open; a closed group keeps its last leader as history.
    leader_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("people.id", deferrable=True, initially="DEFERRED", use_alter=True)
    )
    # Where the group meets: an address, place name or Google Maps link. Only its members, its
    # leader, the church's ADMIN and the OWNER see it (docs/verification.md, "Home group leaders").
    # Its pin (PinColumns) is seen by the same people, and set only by its leader (D-59).
    location: Mapped[str | None] = mapped_column(String(500))
    # The area it meets in, in a few words ("Al Barsha, Thursday evenings"). Public: anyone
    # choosing a group sees it, unlike the location. Only its leader changes it.
    area: Mapped[str | None] = mapped_column(String(120))
    # The most people it holds, its leader and applicants included; None: no limit. Only its
    # leader changes it (docs/verification.md, "Home group leaders", step 6).
    capacity: Mapped[int | None] = mapped_column(Integer)
    # The member whose home it meets in (a HOST, and a member of the group); None for a group
    # started without a volunteer home, or once its host stops hosting (decision D-57).
    host_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("people.id", use_alter=True, name="fk_home_groups_host_id_people")
    )
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    closed_at: Mapped[datetime | None] = mapped_column()

    __table_args__ = (
        UniqueConstraint("id", "church_id"),  # target of the composite key on people
        CheckConstraint("capacity IS NULL OR capacity BETWEEN 1 AND 1000", name="capacity_range"),
        meeting_constraint(),
        pin_constraint(),
        Index(
            "uq_home_groups_open_name",
            "church_id",
            text("lower(name)"),
            unique=True,
            postgresql_where=text("closed_at IS NULL"),
        ),
        Index(None, "church_id"),
        Index(None, "host_id"),
    )


class Person(PinColumns, UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """One account and one status per person (ADR-0017).

    A provider's pin (PinColumns) is roughly where they are based. Only they, the church's ADMIN
    and the OWNER see it; searchers never do (decision D-60).
    """

    __tablename__ = "people"

    status: Mapped[str] = mapped_column(String(20))
    church_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("churches.id"))
    # NULL if and only if the person is revoked, the account is closed, or they are PENDING and
    # waiting to be placed in a group by one of the church's leaders (placement_area is set).
    home_group_id: Mapped[uuid.UUID | None] = mapped_column()
    last_home_group_id: Mapped[uuid.UUID | None] = mapped_column()

    # Personal details; all NULL once the account is closed.
    full_name: Mapped[str | None] = mapped_column(String(200))
    email: Mapped[str | None] = mapped_column(String(320))
    mobile_number: Mapped[str | None] = mapped_column(String(20))
    password_hash: Mapped[str | None] = mapped_column(Text)

    requested_status: Mapped[str | None] = mapped_column(String(20))
    # What they wrote to introduce themselves when they joined. Only those who may admit them
    # (their group's leader, the church's ADMIN and the OWNER) see it.
    introduction: Mapped[str | None] = mapped_column(String(2000))
    # Only while PENDING and waiting to be placed: their own public area, in a few words. Every
    # leader of an open group in their church sees it, and the first to take them into their group
    # clears it.
    placement_area: Mapped[str | None] = mapped_column(String(120))
    status_set_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("people.id"))
    flagged_for_recheck: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false()
    )
    # The provider conditions (such as a credible testimony) are confirmed (D-67). A SEARCHER with
    # it is a Christian searcher, who vouches and leads like a PROVIDER. Set at admission or later
    # by a leader, and whenever the person is PROVIDER or above, so someone who steps down to
    # searcher stays a Christian searcher (see `_keep_testimony`). Cleared on revocation (a breach
    # of trust) and when the account closes.
    testimony_confirmed: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false()
    )
    # Beside the status, never part of it (decision D-57): "pending_host" with an open home offer
    # not in use, "host" while a group meets in their home.
    host_status: Mapped[str] = mapped_column(String(20), default="none", server_default="none")

    # Provider profile.
    whatsapp_availability: Mapped[bool] = mapped_column(
        Boolean, default=False, server_default=false()
    )
    nationality: Mapped[str | None] = mapped_column(String(100))
    primary_language: Mapped[str | None] = mapped_column(String(100))
    rate_per_hour: Mapped[Decimal | None] = mapped_column(Numeric(10, 2))
    rate_currency: Mapped[str | None] = mapped_column(String(3))
    is_rate_negotiable: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    # A few words about themselves (≤500 chars); searchers see it (D-62). Cleared on closing.
    about_me: Mapped[str | None] = mapped_column(String(500))
    # Where they do business, as they write it; searchers see it (D-61). Cleared on closing.
    business_address: Mapped[str | None] = mapped_column(String(300))
    # How far they will travel for work, in kilometres; searchers see it.
    travel_radius_km: Mapped[int | None] = mapped_column(Integer)

    last_login_at: Mapped[datetime | None] = mapped_column()
    closed_at: Mapped[datetime | None] = mapped_column()

    @validates("status")
    def _keep_testimony(self, _key: str, status: str) -> str:
        """PROVIDER and above meet the provider conditions, so they keep them when they step down
        to searcher; a revocation ends them (D-67)."""
        if status == "revoked":
            self.testimony_confirmed = False
        elif STATUS_RANK.get(status, -1) >= STATUS_RANK["provider"]:  # the database checks the rest
            self.testimony_confirmed = True
        return status

    __table_args__ = (
        ForeignKeyConstraint(
            ["home_group_id", "church_id"],
            ["home_groups.id", "home_groups.church_id"],
            name="fk_people_home_group_id_home_groups",
        ),
        # A revoked person stays on their church's list: the group they were removed from is in it.
        ForeignKeyConstraint(
            ["last_home_group_id", "church_id"],
            ["home_groups.id", "home_groups.church_id"],
            name="fk_people_last_home_group_id_home_groups",
        ),
        CheckConstraint(sql_in("status", STATUSES), name="status_valid"),
        CheckConstraint(sql_in("host_status", HOST_STATUSES), name="host_status_valid"),
        CheckConstraint(
            "requested_status IS NULL OR " + sql_in("requested_status", REQUESTED_STATUSES),
            name="requested_status_valid",
        ),
        CheckConstraint(
            "(home_group_id IS NULL) = "
            "(status = 'revoked' OR closed_at IS NOT NULL OR placement_area IS NOT NULL)",
            name="group_matches_status",
        ),
        CheckConstraint(
            "placement_area IS NULL OR (status = 'pending' AND closed_at IS NULL)",
            name="placement_only_pending",
        ),
        pin_constraint(),
        CheckConstraint(
            "closed_at IS NOT NULL OR (full_name IS NOT NULL AND email IS NOT NULL "
            "AND mobile_number IS NOT NULL AND password_hash IS NOT NULL)",
            name="open_has_details",
        ),
        CheckConstraint(
            "closed_at IS NULL OR (full_name IS NULL AND email IS NULL "
            "AND mobile_number IS NULL AND password_hash IS NULL)",
            name="closed_has_no_details",
        ),
        CheckConstraint("email IS NULL OR email = lower(email)", name="email_lowercase"),
        CheckConstraint("full_name IS NULL OR char_length(full_name) >= 2", name="name_length"),
        CheckConstraint("rate_per_hour IS NULL OR rate_per_hour >= 0", name="rate_non_negative"),
        CheckConstraint(
            "travel_radius_km IS NULL OR travel_radius_km BETWEEN 1 AND 500",
            name="travel_radius_range",
        ),
        CheckConstraint(
            "rate_currency IS NULL OR rate_currency ~ '^[A-Z]{3}$'", name="currency_iso"
        ),
        CheckConstraint(
            "(rate_per_hour IS NULL) = (rate_currency IS NULL)", name="rate_with_currency"
        ),
        # Open accounts are unique by email and by mobile number across the installation;
        # revoked accounts count as open, which stops a revoked person signing up again.
        Index(
            "uq_people_open_email",
            text("lower(email)"),
            unique=True,
            postgresql_where=text("closed_at IS NULL"),
        ),
        Index(
            "uq_people_open_mobile",
            "mobile_number",
            unique=True,
            postgresql_where=text("closed_at IS NULL"),
        ),
        Index(None, "church_id", "status"),
        Index(None, "home_group_id", "status"),
        Index(None, "last_home_group_id"),
        Index(None, "status_set_by_id"),
        Index(None, "created_at"),
        Index(
            "ix_people_providers",
            "created_at",
            postgresql_where=text(
                "status IN ('provider', 'verifier', 'admin', 'owner') AND closed_at IS NULL"
            ),
        ),
    )
