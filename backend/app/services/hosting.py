"""Keeps hosting in step with what happens to people and groups (docs/verification.md,
"Volunteers", point 5; invariant 8).

Whatever moves, closes, revokes or appoints someone, or closes a group, does so in many services.
Rather than each of them remembering hosting, this runs before every flush and settles it:

- a group that closes opens its home offer again (its host is a PENDING_HOST);
- a HOST who leaves the group meeting in their home (a move, leaving Skills, a revocation) stops
  hosting: the group keeps its details, the offer is withdrawn and the church's ADMIN is told;
- someone revoked or closed withdraws their open offers, and someone who now leads (VERIFIER or
  above) withdraws their leader offer and the home offers not in use;
- the host status then follows the offers.
"""

import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import event, inspect, select
from sqlalchemy.orm import Session

from app.models.church import Church, HomeGroup, Person
from app.models.enums import STATUS_RANK
from app.models.trust import Notification
from app.models.volunteers import HomeOffer, LeaderOffer

HOST_STOPPED = "host_stopped"  # to the ADMIN: a host stopped hosting a group (subject: the host)


def _changed(obj: object, *names: str) -> bool:
    state = inspect(obj)
    if state is None:
        return False
    return any(state.attrs[name].history.has_changes() for name in names)


def _rows(db: Session, model: type[Any], column: str, value: uuid.UUID) -> list[Any]:
    """The rows whose `column` is `value`, as this session sees them: changes not yet flushed
    included (the identity map holds them), and new rows too."""
    found = list(db.scalars(select(model).where(getattr(model, column) == value)))
    found += [o for o in db.new if isinstance(o, model) and getattr(o, column) == value]
    return [o for o in found if getattr(o, column) == value]


def settle_host_status(db: Session, person: Person) -> None:
    """HOST while a group meets in their home, PENDING_HOST with an open home offer not in use,
    NONE otherwise."""
    with db.no_autoflush:
        hosting = any(g.closed_at is None for g in _rows(db, HomeGroup, "host_id", person.id))
        waiting = any(
            o.group_id is None and o.withdrawn_at is None
            for o in _rows(db, HomeOffer, "host_id", person.id)
        )
    status = "host" if hosting else "pending_host" if waiting else "none"
    if person.host_status != status:
        person.host_status = status


def stop_hosting(db: Session, group: HomeGroup, host: Person, now: datetime) -> None:
    """The group no longer meets in the host's home; it keeps its details and the ADMIN is told."""
    group.host_id = None
    for offer in db.scalars(
        select(HomeOffer).where(HomeOffer.group_id == group.id, HomeOffer.withdrawn_at.is_(None))
    ):
        offer.withdrawn_at = now
    church = db.get(Church, group.church_id)
    if church is not None and church.admin_id is not None and church.admin_id != host.id:
        db.add(Notification(person_id=church.admin_id, kind=HOST_STOPPED, subject_id=host.id))


def _settle(db: Session, _context: object, _instances: object) -> None:
    now = datetime.now(UTC)
    people: dict[uuid.UUID, Person] = {}
    with db.no_autoflush:
        closed_groups = [
            o
            for o in db.dirty
            if isinstance(o, HomeGroup) and o.closed_at is not None and _changed(o, "closed_at")
        ]
        if closed_groups:
            # Their homes are free again: each offer waits to be paired once more.
            for offer in db.scalars(
                select(HomeOffer).where(
                    HomeOffer.group_id.in_([g.id for g in closed_groups]),
                    HomeOffer.withdrawn_at.is_(None),
                )
            ):
                offer.group_id = None
                host = db.get(Person, offer.host_id)
                if host is not None:
                    people[host.id] = host
        changed = [
            o
            for o in db.dirty
            if isinstance(o, Person) and _changed(o, "home_group_id", "status", "closed_at")
        ]
        # Only these can have offers to end (one query for everyone, however many changed).
        ending = [
            p
            for p in changed
            if p.closed_at is not None
            or p.status == "revoked"
            or STATUS_RANK[p.status] >= STATUS_RANK["verifier"]
        ]
        if ending:
            ids = [p.id for p in ending]
            for leader_offer in db.scalars(
                select(LeaderOffer).where(
                    LeaderOffer.person_id.in_(ids), LeaderOffer.closed_at.is_(None)
                )
            ):
                leader_offer.closed_at = now
        # Hosting needs settling only for someone with a host status (it is kept up to date).
        hosts = [p for p in changed if p.host_status != "none"]
        for person in hosts:
            gone = person.closed_at is not None or person.status == "revoked"
            if gone or STATUS_RANK[person.status] >= STATUS_RANK["verifier"]:
                for home in db.scalars(
                    select(HomeOffer).where(
                        HomeOffer.host_id == person.id,
                        HomeOffer.group_id.is_(None),
                        HomeOffer.withdrawn_at.is_(None),
                    )
                ):
                    home.withdrawn_at = now
            for group in db.scalars(
                select(HomeGroup).where(
                    HomeGroup.host_id == person.id, HomeGroup.closed_at.is_(None)
                )
            ):
                if gone or person.home_group_id != group.id:
                    stop_hosting(db, group, person, now)
            people[person.id] = person
        for person in people.values():
            settle_host_status(db, person)


event.listen(Session, "before_flush", _settle)
