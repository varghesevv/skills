"""Where a home group meets (docs/verification.md, "Home group leaders", step 3).

Its members (SEARCHER or above), its leader, the church's ADMIN and the OWNER see it; only its
leader changes it. Anyone else is told the group does not exist.
"""

import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import HomeGroup, Person
from app.models.enums import STATUS_RANK
from app.schemas.meeting import Meeting
from app.schemas.meeting import set_meeting as set_meeting_of
from app.schemas.pin import Pin
from app.schemas.pin import set_pin as set_pin_of


def _open_group(db: Session, group_id: uuid.UUID) -> HomeGroup:
    group = db.get(HomeGroup, group_id)
    if group is None or group.closed_at is not None:
        raise ApiError(404, "not_found", "There is no such home group")
    return group


def can_edit(person: Person, group: HomeGroup) -> bool:
    """Only the group's leader: where it meets is theirs to say."""
    return group.leader_id == person.id


def can_see(person: Person, group: HomeGroup) -> bool:
    return (
        can_edit(person, group)
        or person.status == "owner"
        or (person.status == "admin" and person.church_id == group.church_id)
        or (
            person.home_group_id == group.id
            and person.status != "revoked"
            and STATUS_RANK[person.status] >= STATUS_RANK["searcher"]
        )
    )


def read(db: Session, person: Person, group_id: uuid.UUID) -> HomeGroup:
    group = _open_group(db, group_id)
    if not can_see(person, group):
        raise ApiError(404, "not_found", "There is no such home group")
    return group


def set_location(
    db: Session, person: Person, group_id: uuid.UUID, location: str | None
) -> HomeGroup:
    group = read(db, person, group_id)
    if not can_edit(person, group):
        raise ApiError(403, "status_not_allowed", "You may not make this change")
    group.location = location
    db.commit()
    return group


def set_pin(db: Session, person: Person, group_id: uuid.UUID, pin: Pin | None) -> HomeGroup:
    """Only the leader, like the location; seen by the same people (decision D-59)."""
    group = read(db, person, group_id)
    if not can_edit(person, group):
        raise ApiError(403, "status_not_allowed", "You may not make this change")
    set_pin_of(group, pin)
    db.commit()
    return group


def set_area(db: Session, person: Person, group_id: uuid.UUID, area: str) -> HomeGroup:
    """Only the leader, like the location. The area is public: anyone choosing a group sees it."""
    group = read(db, person, group_id)
    if not can_edit(person, group):
        raise ApiError(403, "status_not_allowed", "You may not make this change")
    group.area = area
    db.commit()
    return group


def set_meeting(db: Session, person: Person, group_id: uuid.UUID, meeting: Meeting) -> HomeGroup:
    """Only the leader, like the location. When the group meets is public."""
    group = read(db, person, group_id)
    if not can_edit(person, group):
        raise ApiError(403, "status_not_allowed", "You may not make this change")
    if group.host_id is not None:
        # While it meets in a home, on one of the home's days and inside its window (D-58).
        from app.models.volunteers import HomeOffer
        from app.services.volunteers import fits_home

        home = db.scalar(
            select(HomeOffer).where(
                HomeOffer.group_id == group.id, HomeOffer.withdrawn_at.is_(None)
            )
        )
        if home is not None and not fits_home(home, meeting):
            raise ApiError(
                422,
                "outside_home_window",
                "The home is free only on its days, inside its window",
            )
    set_meeting_of(group, meeting)
    db.commit()
    return group


def set_capacity(db: Session, person: Person, group_id: uuid.UUID, capacity: int) -> HomeGroup:
    """Only the leader, like the location (docs/verification.md, "Home group leaders", step 6).
    It may be below the people already in the group: nobody is removed."""
    group = read(db, person, group_id)
    if not can_edit(person, group):
        raise ApiError(403, "status_not_allowed", "You may not make this change")
    group.capacity = capacity
    db.commit()
    return group
