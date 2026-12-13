import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import Person
from app.schemas.placements import Placed, PlacementList
from app.services import placement

router = APIRouter(prefix="/placements", tags=["placements"])

Leader = Annotated[Person, Depends(current_person("verifier"))]


@router.get("")
def list_waiting(
    leader: Leader,
    db: Annotated[Session, Depends(get_session)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> PlacementList:
    """The people in my church who joined without choosing a group and wait for a leader to place
    them, longest waiting first. Only for someone who leads an open group (`409 no_home_group`).
    Paged: `limit` (1 to 100, default 50) and `offset`."""
    items, total = placement.listing(db, leader, limit=limit, offset=offset)
    return PlacementList(items=items, total=total)


@router.post("/{person_id}/take")
def take(
    person_id: uuid.UUID, leader: Leader, db: Annotated[Session, Depends(get_session)]
) -> Placed:
    """Take the person into the group I lead. They become an ordinary PENDING applicant there and
    leave every other leader's list. `409 not_waiting` when another leader took them first, they
    chose a group themselves or they left; `409 group_full` when my group has no room."""
    group = placement.take(db, leader, person_id)
    return Placed(id=person_id, home_group=group.id)
