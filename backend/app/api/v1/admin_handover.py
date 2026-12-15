"""An ADMIN asks the OWNER to let them hand over (docs/verification.md, "Succession", point 6)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import Person
from app.schemas.admin_handover import (
    AdminHandoverAsk,
    AdminHandoverCurrent,
    AdminHandoverList,
    AdminHandoverOut,
)
from app.services import admin_handover

router = APIRouter(prefix="/admin-handover", tags=["admin-handover"])

Admin = Annotated[Person, Depends(current_person("admin"))]
Owner = Annotated[Person, Depends(current_person("owner"))]
Db = Annotated[Session, Depends(get_session)]


@router.post("", status_code=status.HTTP_201_CREATED)
def ask(body: AdminHandoverAsk, admin: Admin, db: Db) -> AdminHandoverOut:
    """The ADMIN of a church (never the OWNER, who hands over the OWNER role instead) asks the
    OWNER to let them hand over. Name the new ADMIN, a member of the church (SEARCHER or above),
    and, if you lead a home group with others in it, its new leader, a member of it (it may be the
    new ADMIN; `409 successor_required` without one). Nothing changes until the OWNER decides; one
    request is open at a time (`409 admin_handover_open`). The OWNER is told."""
    request = admin_handover.ask(
        db,
        admin,
        body.new_admin_id,
        body.successor_leader_id,
        body.former_admin_status,
        body.reason,
    )
    return admin_handover.view(db, request)


@router.get("/mine")
def mine(admin: Admin, db: Db) -> AdminHandoverCurrent:
    """Your open request, if any."""
    request = admin_handover.current(db, admin)
    return AdminHandoverCurrent(request=admin_handover.view(db, request) if request else None)


@router.post("/{request_id}/withdraw", status_code=status.HTTP_204_NO_CONTENT)
def withdraw(request_id: uuid.UUID, admin: Admin, db: Db) -> Response:
    """Withdraw your open request; the OWNER is told."""
    admin_handover.withdraw(db, admin, request_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("")
def open_requests(owner: Owner, db: Db) -> AdminHandoverList:
    """The OWNER: the open requests, oldest first."""
    return AdminHandoverList(
        items=[admin_handover.view(db, r) for r in admin_handover.open_requests(db)]
    )


@router.post("/{request_id}/accept", status_code=status.HTTP_204_NO_CONTENT)
def accept(request_id: uuid.UUID, owner: Owner, db: Db) -> Response:
    """The OWNER accepts. In one transaction the named member becomes the ADMIN (keeping any group
    they lead), the named member leads the old ADMIN's group, and the old ADMIN becomes a provider
    or a searcher, set by the OWNER (or a VERIFIER, if they are alone in their group). Fails if
    anyone named is no longer eligible (`409 successor_not_member`, `409 request_stale`): decline
    the request then."""
    admin_handover.accept(db, owner, request_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/{request_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline(request_id: uuid.UUID, owner: Owner, db: Db) -> Response:
    """The OWNER declines; nothing changes, and the ADMIN is told."""
    admin_handover.decline(db, owner, request_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
