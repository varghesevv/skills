"""A VERIFIER asks to step down (docs/verification.md, "Succession", point 5).

A VERIFIER never stops leading on their own: they ask the ADMIN of their church, with an optional
reason, and keep leading until it is decided. The ADMIN (or the OWNER) appoints a successor, a
member of the group or a member of another group of the church who moves in to lead it, and the
VERIFIER stays in the group as a PROVIDER (or a SEARCHER); or declines, and they keep leading. The
VERIFIER can withdraw the request while it is open. The request can wait as long as it takes: the
right successor may not even have joined the church yet. An ADMIN or the OWNER who leads a group
hands it on themselves instead (`succession.replace_leader`).
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import Select, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Church, HomeGroup, Person
from app.models.trust import Notification, StepDownRequest
from app.schemas.church import IdName
from app.schemas.step_down import StepDownOut
from app.services import moves, succession
from app.services.locks import lock_people

STEP_DOWN_REQUESTED = "step_down_requested"  # to the ADMIN: a leader asks to step down
STEP_DOWN_DECLINED = "step_down_declined"  # to the leader: the ADMIN declined
STEP_DOWN_WITHDRAWN = "step_down_withdrawn"  # to the ADMIN: the leader withdrew it


def view(db: Session, request: StepDownRequest) -> StepDownOut:
    leader = db.get(Person, request.leader_id)
    group = db.get(HomeGroup, request.home_group_id)
    church = db.get(Church, request.church_id)
    return StepDownOut(
        id=request.id,
        leader=IdName(id=request.leader_id, name=(leader.full_name if leader else "") or ""),
        group=IdName(id=request.home_group_id, name=group.name if group else ""),
        church=IdName(id=request.church_id, name=church.name if church else ""),
        reason=request.reason,
        created_at=request.created_at,
    )


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        diag = getattr(error.orig, "diag", None)
        if getattr(diag, "constraint_name", None) == "uq_step_down_requests_one_open":
            raise ApiError(409, "step_down_open", "You have already asked to step down") from None
        raise ApiError(
            409, "state_changed", "Something changed meanwhile. Reload and try again."
        ) from None


def _led_group(db: Session, person: Person) -> HomeGroup | None:
    group = db.get(HomeGroup, person.home_group_id) if person.home_group_id else None
    if group is None or group.closed_at is not None or group.leader_id != person.id:
        return None
    return group


def _still_leads() -> Select[tuple[StepDownRequest]]:
    """The open requests whose leader still leads the group they asked about. One that is no
    longer so (the group closed, or someone else came to lead it) has nothing left to decide."""
    return (
        select(StepDownRequest)
        .join(HomeGroup, HomeGroup.id == StepDownRequest.home_group_id)
        .where(
            StepDownRequest.outcome.is_(None),
            HomeGroup.closed_at.is_(None),
            HomeGroup.leader_id == StepDownRequest.leader_id,
        )
    )


def _close_stale(db: Session, leader_id: uuid.UUID) -> None:
    """Close an open request of the leader that has nothing left to decide, so they can ask
    again about the group they lead now."""
    stale = db.scalar(
        select(StepDownRequest).where(
            StepDownRequest.leader_id == leader_id,
            StepDownRequest.outcome.is_(None),
            StepDownRequest.id.not_in(_still_leads().with_only_columns(StepDownRequest.id)),
        )
    )
    if stale is not None:
        stale.outcome = "withdrawn"
        stale.decided_at = datetime.now(UTC)
        db.flush()


def ask(db: Session, actor: Person, reason: str | None) -> StepDownRequest:
    me = lock_people(db, [actor.id]).get(actor.id)
    if me is None or me.closed_at is not None:
        raise ApiError(403, "forbidden", "You are not allowed to do this")
    if me.status != "verifier":  # an ADMIN or the OWNER hand on their own group themselves
        raise ApiError(
            403, "status_not_allowed", "Hand on your home group yourself, from Home groups"
        )
    group = _led_group(db, me)
    if group is None:
        raise ApiError(409, "state_changed", "You do not lead a home group")
    church = db.get(Church, me.church_id)
    if church is None or church.closed_at is not None:
        raise ApiError(409, "church_closed", "This church is closed")
    _close_stale(db, me.id)
    request = StepDownRequest(
        leader_id=me.id,
        home_group_id=group.id,
        church_id=church.id,
        reason=(reason or "").strip() or None,
    )
    db.add(request)
    db.add(Notification(person_id=church.admin_id, kind=STEP_DOWN_REQUESTED, subject_id=me.id))
    _commit(db)
    return request


def current(db: Session, leader: Person) -> StepDownRequest | None:
    return db.scalar(_still_leads().where(StepDownRequest.leader_id == leader.id))


def open_requests(db: Session, person: Person) -> list[StepDownRequest]:
    """An ADMIN decides those of their church, the OWNER those of every church; oldest first."""
    query = _still_leads()
    if person.status != "owner":
        query = query.where(StepDownRequest.church_id == person.church_id)
    return list(db.scalars(query.order_by(StepDownRequest.created_at, StepDownRequest.id)))


def open_query(person: Person) -> Select[tuple[uuid.UUID]]:
    """The ids of the open requests the person decides (for the small numbers on the Admin tab)."""
    query = _still_leads().with_only_columns(StepDownRequest.id)
    if person.status != "owner":
        query = query.where(StepDownRequest.church_id == person.church_id)
    return query


def _found(db: Session, actor: Person, request_id: uuid.UUID) -> StepDownRequest:
    found = db.get(StepDownRequest, request_id)
    in_scope = found is not None and (
        actor.status == "owner" or (actor.status == "admin" and found.church_id == actor.church_id)
    )
    if found is None or not in_scope:
        raise ApiError(404, "not_found", "There is no such request")
    if found.outcome is not None:
        raise ApiError(409, "not_open", "This request has been decided")
    return found


def _lock_open(db: Session, request_id: uuid.UUID) -> StepDownRequest:
    request = db.get(StepDownRequest, request_id, with_for_update=True, populate_existing=True)
    if request is None:
        raise ApiError(404, "not_found", "There is no such request")
    if request.outcome is not None:
        raise ApiError(409, "not_open", "This request has been decided")
    return request


def _decider(people: dict[uuid.UUID, Person], actor: Person, church_id: uuid.UUID) -> Person:
    """The actor, read again from the locked row: an ADMIN revoked or changed at this moment
    decides nothing."""
    me = people.get(actor.id)
    if (
        me is None
        or me.closed_at is not None
        or me.status not in ("admin", "owner")
        or (me.status == "admin" and me.church_id != church_id)
    ):
        raise ApiError(403, "forbidden", "You are not allowed to do this")
    return me


def appoint(
    db: Session,
    actor: Person,
    request_id: uuid.UUID,
    successor_id: uuid.UUID,
    former_leader_status: str,
) -> StepDownRequest:
    """Appoint the successor and step the leader down, in one transaction. A member of another
    group of the church moves in first, if the group has room for them."""
    found = _found(db, actor, request_id)
    # The people first, then the rows (the order of locks in services/locks.py).
    people = lock_people(db, [actor.id, found.leader_id, successor_id])
    me = _decider(people, actor, found.church_id)
    group = db.get(HomeGroup, found.home_group_id)
    if group is None or group.closed_at is not None or group.leader_id != found.leader_id:
        raise ApiError(
            409, "request_stale", "This leader no longer leads that home group; decline it"
        )
    successor = people.get(successor_id)
    if successor is None or successor.id == found.leader_id:
        raise ApiError(409, "successor_not_member", "Choose a member of the church")
    if successor.home_group_id != group.id:
        # A member of another group of the church moves in to lead this one. A leader of a group
        # leads their own (and an applicant is not a member yet).
        source = db.get(HomeGroup, successor.home_group_id) if successor.home_group_id else None
        if (
            successor.closed_at is not None
            or successor.church_id != group.church_id
            or successor.status not in ("searcher", "provider")
            or source is None
            or source.closed_at is not None
        ):
            raise ApiError(
                409,
                "successor_not_member",
                "The successor must be a member of the church who leads no group",
            )
        moves._perform(db, successor, source, group, me)
    succession.replace_leader(db, me, group.id, successor.id, former_leader_status)
    request = _lock_open(db, request_id)
    request.outcome = "appointed"
    request.successor_id = successor.id
    request.decided_by_id = me.id
    request.decided_at = datetime.now(UTC)
    succession.end_commit(db)
    return request


def decline(db: Session, actor: Person, request_id: uuid.UUID) -> StepDownRequest:
    found = _found(db, actor, request_id)
    me = _decider(lock_people(db, [actor.id]), actor, found.church_id)
    request = _lock_open(db, request_id)
    request.outcome = "declined"
    request.decided_by_id = me.id
    request.decided_at = datetime.now(UTC)
    db.add(Notification(person_id=request.leader_id, kind=STEP_DOWN_DECLINED, subject_id=me.id))
    _commit(db)
    return request


def withdraw(db: Session, actor: Person, request_id: uuid.UUID) -> StepDownRequest:
    found = db.get(StepDownRequest, request_id)
    if found is None or found.leader_id != actor.id:
        raise ApiError(404, "not_found", "There is no such request")
    lock_people(db, [actor.id])
    request = _lock_open(db, request_id)
    request.outcome = "withdrawn"
    request.decided_at = datetime.now(UTC)
    church = db.get(Church, request.church_id)
    if church is not None:
        db.add(
            Notification(person_id=church.admin_id, kind=STEP_DOWN_WITHDRAWN, subject_id=actor.id)
        )
    _commit(db)
    return request
