import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.core.errors import ApiError
from app.models.church import Church, Person
from app.models.labels import Label
from app.schemas.church import IdName
from app.schemas.common import LabelOut
from app.schemas.profiles import LabelCreate, LabelUpdate, SkillApproval, SkillSuggestionWaiting
from app.services import skill_suggestions
from app.services.profiles import label_out

router = APIRouter(prefix="/labels", tags=["labels"])


_ADMITTED = current_person("pending")


def _can_manage(person: Person = Depends(_ADMITTED)) -> Person:
    """Labels are managed by the OWNER; anyone else admitted gets `403 forbidden`."""
    if person.status != "owner":
        raise ApiError(403, "forbidden", "You are not allowed to do this")
    return person


AdminOnly = Annotated[Person, Depends(_can_manage)]


@router.get("")
def list_labels(
    person: Annotated[Person, Depends(current_person("searcher"))],
    db: Session = Depends(get_session),
    label_type: Annotated[
        Literal["skill", "language", "timing", "skill_level"] | None,
        Query(alias="type"),
    ] = None,
    include_inactive: bool = False,
) -> list[LabelOut]:
    query = select(Label).order_by(Label.label_type, Label.label_name)
    if label_type is not None:
        query = query.where(Label.label_type == label_type)
    manages = person.status == "owner"
    if not (include_inactive and manages):
        query = query.where(Label.is_active.is_(True))
    return [label_out(label) for label in db.scalars(query).all()]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_label(body: LabelCreate, _: AdminOnly, db: Session = Depends(get_session)) -> LabelOut:
    label = Label(label_name=body.label_name.strip(), label_type=body.label_type)
    db.add(label)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "label_exists", "This label already exists") from None
    return label_out(label)


@router.patch("/{label_id}")
def update_label(
    label_id: uuid.UUID, body: LabelUpdate, _: AdminOnly, db: Session = Depends(get_session)
) -> LabelOut:
    """Rename or deactivate a label. Labels are never hard-deleted."""
    label = db.get(Label, label_id)
    if label is None:
        raise ApiError(404, "not_found", "Label not found")
    if body.label_name is not None:
        label.label_name = body.label_name.strip()
    if body.is_active is not None:
        label.is_active = body.is_active
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "label_exists", "This label already exists") from None
    return label_out(label)


# ---- suggested skills (decision D-63) ----------------------------------------------------------


@router.get("/suggestions")
def list_suggestions(
    _: AdminOnly, db: Session = Depends(get_session)
) -> list[SkillSuggestionWaiting]:
    """The skills providers have suggested, oldest first, waiting for the OWNER."""
    rows = skill_suggestions.waiting(db)
    churches = {c.id: c for c in db.scalars(select(Church))}
    return [
        SkillSuggestionWaiting(
            id=suggestion.id,
            name=suggestion.name,
            created_at=suggestion.created_at,
            person=IdName(id=person.id, name=person.full_name or ""),
            church=IdName(id=person.church_id, name=churches[person.church_id].name),
        )
        for suggestion, person in rows
    ]


@router.post("/suggestions/{suggestion_id}/approve")
def approve_suggestion(
    suggestion_id: uuid.UUID,
    body: SkillApproval,
    _: AdminOnly,
    db: Session = Depends(get_session),
) -> LabelOut:
    """Adds the skill, under a corrected name if given, ticked for the person who suggested it."""
    return label_out(skill_suggestions.approve(db, suggestion_id, body.label_name))


@router.post("/suggestions/{suggestion_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline_suggestion(
    suggestion_id: uuid.UUID, _: AdminOnly, db: Session = Depends(get_session)
) -> None:
    skill_suggestions.decline(db, suggestion_id)
