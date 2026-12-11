"""An ADMIN asks the OWNER to let them hand over (docs/verification.md, "Succession", point 6).

The ADMIN names the new ADMIN, a member of their church (SEARCHER or above), and, if they lead a
home group with others in it, its new leader, a member of that group. Nothing changes until the
OWNER decides: accepting makes every appointment in one transaction, as when the OWNER replaces an
ADMIN directly (`succession.replace_admin`), and fails if anyone named is no longer eligible;
declining changes nothing. The ADMIN can withdraw the request while it is open. The OWNER, who is
the ADMIN of their own church, hands over the OWNER role instead (`handover.py`).
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Church, HomeGroup, Person
from app.models.trust import AdminHandoverRequest, Notification
from app.schemas.admin_handover import AdminHandoverOut
from app.schemas.church import IdName
from app.services import succession
from app.services.locks import lock_people

ADMIN_HANDOVER_REQUESTED = "admin_handover_requested"  # to the OWNER: an ADMIN asks to hand over
ADMIN_HANDOVER_DECLINED = "admin_handover_declined"  # to the ADMIN: the OWNER declined
ADMIN_HANDOVER_WITHDRAWN = "admin_handover_withdrawn"  # to the OWNER: the ADMIN withdrew it


def _person(db: Session, person_id: uuid.UUID) -> IdName:
    person = db.get(Person, person_id)
    return IdName(id=person_id, name=(person.full_name if person else "") or "")


def view(db: Session, request: AdminHandoverRequest) -> AdminHandoverOut:
    church = db.get(Church, request.church_id)
    return AdminHandoverOut(
        id=request.id,
        admin=_person(db, request.admin_id),
        church=IdName(id=request.church_id, name=church.name if church else ""),
        new_admin=_person(db, request.new_admin_id),
        successor_leader=(
            _person(db, request.successor_leader_id) if request.successor_leader_id else None
        ),
        former_admin_status=request.former_admin_status,
        reason=request.reason,
        created_at=request.created_at,
    )


def _owner(db: Session) -> Person | None:
    return db.scalar(select(Person).where(Person.status == "owner", Person.closed_at.is_(None)))


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError as error:
        db.rollback()
        diag = getattr(error.orig, "diag", None)
        if getattr(diag, "constraint_name", None) == "uq_admin_handover_requests_one_open":
            raise ApiError(
                409, "admin_handover_open", "You have already asked to hand over"
            ) from None
        raise ApiError(
            409, "state_changed", "Something changed meanwhile. Reload and try again."
        ) from None


def _check_new_admin(db: Session, church: Church, admin: Person, new_admin_id: uuid.UUID) -> None:
    new = succession.pick_church_successor(db, church, admin, new_admin_id)
    if new.status == "pending":  # applicants are not members
        raise ApiError(409, "successor_not_member", "The successor must be a member of the church")


def _check_leader(db: Session, admin: Person, successor_leader_id: uuid.UUID | None) -> None:
    group = db.get(HomeGroup, admin.home_group_id) if admin.home_group_id else None
    leads = group is not None and group.closed_at is None and group.leader_id == admin.id
    if successor_leader_id is not None:
        if not leads or group is None:
            raise ApiError(422, "invalid_choice", "There is no group to hand on")
        succession.pick_successor(db, group, admin, successor_leader_id)
    elif leads and group is not None and succession.other_members(db, group, admin.id):
        raise ApiError(
            409, "successor_required", "Name a new leader for your home group: it has other members"
        )


def ask(
    db: Session,
    actor: Person,
    new_admin_id: uuid.UUID,
    successor_leader_id: uuid.UUID | None,
    former_admin_status: str,
    reason: str | None,
) -> AdminHandoverRequest:
    wanted = [i for i in (new_admin_id, successor_leader_id) if i is not None]
    people = lock_people(db, [actor.id, *wanted])
    me = people.get(actor.id)
    if me is None or me.closed_at is not None or me.status != "admin":
        raise ApiError(403, "forbidden", "Only the ADMIN of a church asks to hand over")
    church = db.get(Church, me.church_id)
    if church is None or church.closed_at is not None or church.admin_id != me.id:
        raise ApiError(409, "state_changed", "Something changed meanwhile. Reload.")
    _check_new_admin(db, church, me, new_admin_id)
    _check_leader(db, me, successor_leader_id)
    request = AdminHandoverRequest(
        admin_id=me.id,
        church_id=church.id,
        new_admin_id=new_admin_id,
        successor_leader_id=successor_leader_id,
        former_admin_status=former_admin_status,
        reason=(reason or "").strip() or None,
    )
    owner = _owner(db)  # before the new row, which is only written at the commit
    db.add(request)
    if owner is not None:
        db.add(Notification(person_id=owner.id, kind=ADMIN_HANDOVER_REQUESTED, subject_id=me.id))
    _commit(db)
    return request


def current(db: Session, admin: Person) -> AdminHandoverRequest | None:
    return db.scalar(
        select(AdminHandoverRequest).where(
            AdminHandoverRequest.admin_id == admin.id, AdminHandoverRequest.outcome.is_(None)
        )
    )


def open_requests(db: Session) -> list[AdminHandoverRequest]:
    return list(
        db.scalars(
            select(AdminHandoverRequest)
            .where(AdminHandoverRequest.outcome.is_(None))
            .order_by(AdminHandoverRequest.created_at, AdminHandoverRequest.id)
        )
    )


def _lock_open(db: Session, request_id: uuid.UUID) -> AdminHandoverRequest:
    request = db.get(AdminHandoverRequest, request_id, with_for_update=True, populate_existing=True)
    if request is None:
        raise ApiError(404, "not_found", "There is no such request")
    if request.outcome is not None:
        raise ApiError(409, "not_open", "This request has been decided")
    return request


def _close(request: AdminHandoverRequest, outcome: str) -> None:
    request.outcome = outcome
    request.decided_at = datetime.now(UTC)


def accept(db: Session, owner: Person, request_id: uuid.UUID) -> AdminHandoverRequest:
    found = db.get(AdminHandoverRequest, request_id)
    if found is None:
        raise ApiError(404, "not_found", "There is no such request")
    if found.outcome is not None:
        raise ApiError(409, "not_open", "This request has been decided")
    church = db.get(Church, found.church_id)
    if church is None or church.closed_at is not None or church.admin_id != found.admin_id:
        raise ApiError(
            409, "request_stale", "The ADMIN of this church has changed; decline the request"
        )
    new = db.get(Person, found.new_admin_id)
    if new is None or new.status == "pending":
        raise ApiError(409, "successor_not_member", "The successor must be a member of the church")
    # The people first, then the rows (the order of locks in services/locks.py).
    succession.replace_admin(
        db,
        owner,
        found.church_id,
        found.new_admin_id,
        found.former_admin_status,
        found.successor_leader_id,
    )
    request = _lock_open(db, request_id)
    _close(request, "accepted")
    succession.end_commit(db)
    return request


def decline(db: Session, owner: Person, request_id: uuid.UUID) -> AdminHandoverRequest:
    lock_people(db, [owner.id])
    request = _lock_open(db, request_id)
    _close(request, "declined")
    db.add(
        Notification(person_id=request.admin_id, kind=ADMIN_HANDOVER_DECLINED, subject_id=owner.id)
    )
    _commit(db)
    return request


def withdraw(db: Session, actor: Person, request_id: uuid.UUID) -> AdminHandoverRequest:
    found = db.get(AdminHandoverRequest, request_id)
    if found is None or found.admin_id != actor.id:
        raise ApiError(404, "not_found", "There is no such request")
    lock_people(db, [actor.id])
    request = _lock_open(db, request_id)
    _close(request, "withdrawn")
    owner = _owner(db)
    if owner is not None:
        db.add(Notification(person_id=owner.id, kind=ADMIN_HANDOVER_WITHDRAWN, subject_id=actor.id))
    _commit(db)
    return request
