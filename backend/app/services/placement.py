"""Placing people who joined without choosing a home group (docs/verification.md, "Joining").

Someone who does not know which group is near them joins their church with their own public area
instead of a group. Every leader of an open group in the church sees them, and the first leader to
take them into their own group wins: they become an ordinary PENDING applicant there, and the area
they gave is no longer kept. Nobody admits them before that.
"""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import HomeGroup, Person
from app.schemas.placements import PlacementRow
from app.services.capacity import ensure_room
from app.services.signup import led_group


def _waiting(church_id: uuid.UUID):  # type: ignore[no-untyped-def]
    return (
        Person.church_id == church_id,
        Person.status == "pending",
        Person.closed_at.is_(None),
        Person.placement_area.is_not(None),
    )


def listing(
    db: Session, leader: Person, *, limit: int, offset: int
) -> tuple[list[PlacementRow], int]:
    """The people waiting to be placed in the leader's church, longest waiting first."""
    group = led_group(db, leader)
    where = _waiting(group.church_id)
    total = db.scalar(select(func.count()).select_from(Person).where(*where)) or 0
    people = db.scalars(
        select(Person)
        .where(*where)
        .order_by(Person.created_at, Person.id)
        .limit(limit)
        .offset(offset)
    ).all()
    return (
        [
            PlacementRow(
                id=p.id,
                full_name=p.full_name or "",
                area=p.placement_area or "",
                introduction=p.introduction,
                requested_status=p.requested_status,
                created_at=p.created_at,
            )
            for p in people
        ],
        total,
    )


def take(db: Session, leader: Person, person_id: uuid.UUID) -> HomeGroup:
    """Put the person into the leader's own group, if they are still waiting and it has room."""
    group = led_group(db, leader)
    person = db.get(Person, person_id, with_for_update=True, populate_existing=True)
    if (
        person is None
        or person.church_id != group.church_id
        or person.status != "pending"
        or person.closed_at is not None
        or person.placement_area is None
    ):
        # Someone else took them a moment ago, they chose a group themselves, or they left.
        # Nothing was changed: the lock ends with the request.
        raise ApiError(409, "not_waiting", "This person is no longer waiting to be placed")
    ensure_room(db, group)  # nothing is changed when the group is full
    person.home_group_id = group.id
    person.placement_area = None
    db.commit()
    return group
