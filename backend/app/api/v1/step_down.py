"""A VERIFIER asks to step down (docs/verification.md, "Succession", point 5)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import Person
from app.schemas.step_down import (
    StepDownAppoint,
    StepDownAsk,
    StepDownCurrent,
    StepDownList,
    StepDownOut,
)
from app.services import step_down

router = APIRouter(prefix="/step-down-requests", tags=["step-down-requests"])

Leader = Annotated[Person, Depends(current_person("verifier"))]
Admin = Annotated[Person, Depends(current_person("admin"))]
Db = Annotated[Session, Depends(get_session)]


@router.post("", status_code=status.HTTP_201_CREATED)
def ask(body: StepDownAsk, leader: Leader, db: Db) -> StepDownOut:
    """A VERIFIER asks the ADMIN of their church to appoint who leads their home group from now
    on, with an optional reason (up to 500 characters). They keep leading until it is decided;
    one request is open at a time (`409 step_down_open`). The ADMIN is told. An ADMIN or the OWNER
    hand on their own group instead (`403 status_not_allowed`)."""
    return step_down.view(db, step_down.ask(db, leader, body.reason))


@router.get("/mine")
def mine(leader: Leader, db: Db) -> StepDownCurrent:
    """Your open request, if any."""
    request = step_down.current(db, leader)
    return StepDownCurrent(request=step_down.view(db, request) if request else None)


@router.post("/{request_id}/withdraw", status_code=status.HTTP_204_NO_CONTENT)
def withdraw(request_id: uuid.UUID, leader: Leader, db: Db) -> Response:
    """Withdraw your open request; the ADMIN is told."""
    step_down.withdraw(db, leader, request_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("")
def open_requests(admin: Admin, db: Db) -> StepDownList:
    """The open requests an ADMIN decides (their church's; the OWNER's: every church's), oldest
    first."""
    return StepDownList(items=[step_down.view(db, r) for r in step_down.open_requests(db, admin)])


@router.post("/{request_id}/appoint", status_code=status.HTTP_204_NO_CONTENT)
def appoint(request_id: uuid.UUID, body: StepDownAppoint, admin: Admin, db: Db) -> Response:
    """Appoint who leads the group from now on: a member of it, or a member of another group of
    the church (SEARCHER or PROVIDER) who moves in to lead it (`409 group_full` when it has no
    room). In one transaction they become its leader (a VERIFIER unless higher) and the leader
    stepping down stays in the group as `former_leader_status`. `409 successor_not_member` for
    anyone else; `409 request_stale` when the leader no longer leads that group (decline it)."""
    step_down.appoint(db, admin, request_id, body.successor_id, body.former_leader_status)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{request_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline(request_id: uuid.UUID, admin: Admin, db: Db) -> Response:
    """Decline; the leader keeps leading and is told."""
    step_down.decline(db, admin, request_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
