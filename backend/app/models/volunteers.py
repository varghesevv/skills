"""Volunteer leaders and volunteer homes, which the church's ADMIN pairs into new home groups
(docs/verification.md, "Volunteers"; decision D-57)."""

import uuid
from datetime import datetime, time

from sqlalchemy import CheckConstraint, ForeignKey, Index, Integer, String, Time, func, text
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin
from app.models.meeting import DAYS
from app.models.pin import PinColumns, pin_constraint


class LeaderOffer(PinColumns, UUIDPrimaryKeyMixin, Base):
    """An admitted member offering to lead a home group: when they are free, and how far they
    will travel from their own public area. Their pin, if any, only the ADMIN and the OWNER see."""

    __tablename__ = "leader_offers"

    person_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("people.id"))
    church_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("churches.id"))
    area: Mapped[str] = mapped_column(String(120))
    travel_km: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    # Withdrawn, or paired with a home (then group_id says which group they lead).
    closed_at: Mapped[datetime | None] = mapped_column()
    group_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("home_groups.id"))

    __table_args__ = (
        CheckConstraint("travel_km BETWEEN 1 AND 100", name="travel_range"),
        CheckConstraint("group_id IS NULL OR closed_at IS NOT NULL", name="paired_is_closed"),
        pin_constraint(),
        Index(
            "uq_leader_offers_one_open",
            "person_id",
            unique=True,
            postgresql_where=text("closed_at IS NULL"),
        ),
        Index(None, "church_id"),
        Index(None, "group_id"),
    )


class LeaderOfferSlot(UUIDPrimaryKeyMixin, Base):
    """One weekly time a volunteer leader is free."""

    __tablename__ = "leader_offer_slots"

    offer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("leader_offers.id", ondelete="CASCADE"))
    day: Mapped[str] = mapped_column(String(9))
    starts: Mapped[time] = mapped_column(Time)
    ends: Mapped[time] = mapped_column(Time)

    __table_args__ = (
        CheckConstraint("day IN (" + ", ".join(f"'{d}'" for d in DAYS) + ")", name="day_valid"),
        CheckConstraint("ends > starts", name="ends_after_starts"),
        Index(None, "offer_id"),
    )


class HomeOffer(PinColumns, UUIDPrimaryKeyMixin, Base):
    """Someone offering their home for a home group: the weekdays it is free, and the window of
    time on those days within which its group's leader chooses the meeting (D-58)."""

    __tablename__ = "home_offers"

    host_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("people.id"))
    church_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("churches.id"))
    # The address or a Google Maps link: only the ADMIN and the OWNER see it while it is open,
    # and so its pin (PinColumns), which becomes the group's when paired.
    location: Mapped[str] = mapped_column(String(500))
    area: Mapped[str] = mapped_column(String(120))
    capacity: Mapped[int] = mapped_column(Integer)
    days: Mapped[list[str]] = mapped_column(ARRAY(String(9)))
    free_starts: Mapped[time] = mapped_column(Time)
    free_ends: Mapped[time] = mapped_column(Time)
    # The open group meeting there; None while it waits to be paired.
    group_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("home_groups.id"))
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    withdrawn_at: Mapped[datetime | None] = mapped_column()

    __table_args__ = (
        CheckConstraint("capacity BETWEEN 1 AND 1000", name="capacity_range"),
        CheckConstraint(
            "cardinality(days) >= 1 AND days <@ "
            "ARRAY['monday','tuesday','wednesday','thursday','friday','saturday','sunday']"
            "::varchar[]",
            name="days_valid",
        ),
        CheckConstraint("free_ends > free_starts", name="window_valid"),
        pin_constraint(),
        Index(None, "host_id"),
        Index(None, "church_id"),
        Index(None, "group_id"),
    )
