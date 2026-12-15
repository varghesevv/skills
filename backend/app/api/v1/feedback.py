import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import Church, Person
from app.models.feedback import Feedback
from app.schemas.church import IdName
from app.schemas.feedback import (
    FeedbackIn,
    FeedbackList,
    FeedbackOut,
    FeedbackRead,
    FeedbackStatus,
    FeedbackStatusIn,
)
from app.services import feedback

router = APIRouter(tags=["feedback"])

Member = Annotated[Person, Depends(current_person("searcher"))]
Owner = Annotated[Person, Depends(current_person("owner"))]
Db = Annotated[Session, Depends(get_session)]


def _out(item: Feedback) -> FeedbackOut:
    return FeedbackOut.model_validate(item, from_attributes=True)


@router.post("/me/feedback", status_code=status.HTTP_201_CREATED)
def send_feedback(body: FeedbackIn, person: Member, db: Db) -> FeedbackOut:
    """Tell the OWNER about a bug, a missing feature or an idea (decision D-65). Any admitted
    member may; `page` is where they were on the site."""
    return _out(feedback.send(db, person, body.kind, body.text, body.page or None))


@router.get("/me/feedback")
def my_feedback(person: Member, db: Db) -> list[FeedbackOut]:
    """The feedback I sent, newest first, with what the OWNER made of it."""
    return [_out(item) for item in feedback.mine(db, person)]


@router.get("/owner/feedback")
def feedback_list(
    _: Owner,
    db: Db,
    status_filter: Annotated[FeedbackStatus | None, Query(alias="status")] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0, le=100_000)] = 0,
) -> FeedbackList:
    """All feedback, newest first, optionally of one `status`. Paged: `limit` (1 to 100, default
    50) and `offset`."""
    rows, total = feedback.listing(db, status=status_filter, limit=limit, offset=offset)
    churches = {c.id: c.name for c in db.scalars(select(Church))}
    items = [
        FeedbackRead(
            **_out(item).model_dump(),
            person=IdName(id=person.id, name=person.full_name or ""),
            church=IdName(id=person.church_id, name=churches.get(person.church_id, "")),
        )
        for item, person in rows
    ]
    return FeedbackList(items=items, total=total)


@router.patch("/owner/feedback/{feedback_id}")
def mark_feedback(feedback_id: uuid.UUID, body: FeedbackStatusIn, _: Owner, db: Db) -> FeedbackOut:
    """Mark feedback new, planned, done or won't do. The sender is told of planned, done and
    won't do."""
    return _out(feedback.set_status(db, feedback_id, body.status))
