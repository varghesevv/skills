"""Feedback about the site (decision D-65).

An admitted member sends a bug, a missing feature or an idea, with the page they were on. Only
the OWNER reads it, newest first, and marks it planned, done or won't do; the sender is told of
each change. New feedback counts on the OWNER's to-do and each one is notified to them.
"""

import uuid

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Person
from app.models.feedback import Feedback
from app.models.trust import Notification

FEEDBACK_SENT = "feedback_sent"  # notification kind, to the OWNER: a member sent feedback
FEEDBACK_PLANNED = "feedback_planned"  # to the sender: the OWNER plans to do it
FEEDBACK_DONE = "feedback_done"  # to the sender: it is done
FEEDBACK_WONT = "feedback_wont"  # to the sender: it will not be done
_TOLD = {"planned": FEEDBACK_PLANNED, "done": FEEDBACK_DONE, "wont": FEEDBACK_WONT}


def send(db: Session, person: Person, kind: str, text: str, page: str | None) -> Feedback:
    item = Feedback(person_id=person.id, kind=kind, text=text, page=page)
    db.add(item)
    owners = db.scalars(
        select(Person.id).where(Person.status == "owner", Person.closed_at.is_(None))
    )
    for owner_id in owners:
        if owner_id != person.id:
            db.add(Notification(person_id=owner_id, kind=FEEDBACK_SENT, subject_id=person.id))
    db.commit()
    return item


def mine(db: Session, person: Person) -> list[Feedback]:
    return list(
        db.scalars(
            select(Feedback)
            .where(Feedback.person_id == person.id)
            .order_by(Feedback.created_at.desc())
        )
    )


def listing(
    db: Session, *, status: str | None, limit: int, offset: int
) -> tuple[list[tuple[Feedback, Person]], int]:
    query = select(Feedback, Person).join(Person, Person.id == Feedback.person_id)
    counted = select(func.count(Feedback.id))
    if status is not None:
        query = query.where(Feedback.status == status)
        counted = counted.where(Feedback.status == status)
    rows = db.execute(
        query.order_by(Feedback.created_at.desc(), Feedback.id).limit(limit).offset(offset)
    ).all()
    return [(item, person) for item, person in rows], db.scalar(counted) or 0


def set_status(db: Session, feedback_id: uuid.UUID, status: str) -> Feedback:
    item = db.get(Feedback, feedback_id, with_for_update=True)
    if item is None:
        raise ApiError(404, "not_found", "Feedback not found")
    if item.status != status:
        item.status = status
        sender = db.get(Person, item.person_id)
        kind = _TOLD.get(status)
        if kind is not None and sender is not None and sender.closed_at is None:
            db.add(Notification(person_id=sender.id, kind=kind, subject_id=None))
    db.commit()
    db.refresh(item)
    return item


def new_count_query() -> Select[tuple[uuid.UUID]]:
    """The OWNER's to-do: feedback nobody has looked at yet."""
    return select(Feedback.id).where(Feedback.status == "new")
