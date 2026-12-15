"""How many a home group holds (docs/verification.md, "Home group leaders", step 6).

A group holds at most `capacity` people, its leader and PENDING applicants included; a group
without one has no limit. Nobody new is added to a full group, whichever way they would come in;
lowering a capacity never removes anyone.
"""

import uuid
from collections.abc import Iterable

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import HomeGroup, Person


def people_in(db: Session, group_ids: Iterable[uuid.UUID]) -> dict[uuid.UUID, int]:
    """The open people in each group (a revoked person has no group), by group id."""
    ids = list(group_ids)
    if not ids:
        return {}
    rows = db.execute(
        select(Person.home_group_id, func.count())
        .where(Person.home_group_id.in_(ids), Person.closed_at.is_(None))
        .group_by(Person.home_group_id)
    ).all()
    return {group_id: count for group_id, count in rows if group_id is not None}


def places_left(capacity: int | None, people: int) -> int | None:
    """None for a group without a limit; never below 0."""
    return None if capacity is None else max(capacity - people, 0)


def group_places_left(db: Session, group: HomeGroup) -> int | None:
    if group.capacity is None:
        return None
    return places_left(group.capacity, people_in(db, [group.id]).get(group.id, 0))


def ensure_room(db: Session, group: HomeGroup) -> None:
    """Refuse to add a person to a full group. Called just before someone is put in the group.

    Two people joining the last place at once must not both get it: a transaction lock on the
    group's id makes the second wait until the first has committed (or rolled back), and then
    counts again. It is taken only for a group with a limit, after the row locks the callers
    already hold, and is the only lock of its kind, so it cannot wait in a circle.
    """
    if group.capacity is None:
        return
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": f"group:{group.id}"})
    if group_places_left(db, group) == 0:
        raise ApiError(409, "group_full", "This home group is full")
