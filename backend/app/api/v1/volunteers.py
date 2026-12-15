"""Volunteer leaders and volunteer homes, and the ADMIN pairing them (docs/verification.md,
"Volunteers"; decision D-57)."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import Person
from app.schemas.church import IdName
from app.schemas.volunteers import (
    HomeOfferIn,
    HomeOfferOut,
    LeaderOfferIn,
    LeaderOfferOut,
    MyVolunteering,
    Paired,
    Pairing,
    VolunteerBoard,
)
from app.services import volunteers

router = APIRouter(tags=["volunteers"])

Anyone = Annotated[Person, Depends(current_person("pending"))]
Member = Annotated[Person, Depends(current_person("searcher"))]
Admin = Annotated[Person, Depends(current_person("admin"))]
Db = Annotated[Session, Depends(get_session)]


@router.get("/me/volunteering")
def mine(person: Anyone, db: Db) -> MyVolunteering:
    """Your host status, your open offer to lead, and your home offers (open or in use)."""
    return volunteers.mine(db, person)


@router.put("/me/leader-offer")
def offer_to_lead(body: LeaderOfferIn, person: Member, db: Db) -> LeaderOfferOut:
    """Offer to lead a home group, or change your open offer: when you are free each week, your
    own public area and how far you will travel. Only a PROVIDER (`403 status_not_allowed`): a
    searcher need not have a testimony (D-66). The church's ADMIN is told of a new offer."""
    return volunteers.offer_to_lead(db, person, body)


@router.delete("/me/leader-offer", status_code=status.HTTP_204_NO_CONTENT)
def withdraw_leader_offer(person: Member, db: Db) -> Response:
    """Withdraw your open offer to lead."""
    volunteers.withdraw_leader_offer(db, person)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/me/home-offers", status_code=status.HTTP_201_CREATED)
def add_home(body: HomeOfferIn, person: Anyone, db: Db) -> HomeOfferOut:
    """Offer your home for a home group at one weekly time; you become a PENDING_HOST. An
    applicant's home waits until they are admitted. Not a leader (`403 status_not_allowed`). The
    church's ADMIN is told."""
    return volunteers.add_home(db, person, body)


@router.put("/me/home-offers/{offer_id}")
def change_home(offer_id: uuid.UUID, body: HomeOfferIn, person: Anyone, db: Db) -> HomeOfferOut:
    """Change a home offer no group meets in yet (`409 home_in_use`)."""
    return volunteers.change_home(db, person, offer_id, body)


@router.delete("/me/home-offers/{offer_id}", status_code=status.HTTP_204_NO_CONTENT)
def withdraw_home(offer_id: uuid.UUID, person: Anyone, db: Db) -> Response:
    """Withdraw a home offer. If a group meets there you stop hosting it: it keeps its details,
    and the church's ADMIN is told."""
    volunteers.withdraw_home(db, person, offer_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/volunteers")
def board(admin: Admin, db: Db) -> VolunteerBoard:
    """The open offers of your church (the ADMIN's; the OWNER's own church only): the leaders,
    and each home not in use with the leaders free at its time."""
    return volunteers.board(db, admin)


@router.post("/volunteers/pair", status_code=status.HTTP_201_CREATED)
def pair(body: Pairing, admin: Admin, db: Db) -> Paired:
    """Start a home group from a volunteer leader and a volunteer home, in one step: the group
    takes the home's location, area, time and capacity; the leader moves in as its VERIFIER and
    the host as a member, a HOST. `409 offer_closed`, `leader_unavailable`, `host_not_admitted`,
    `not_free` (the leader is not free at the home's time), `group_name_taken`."""
    group = volunteers.pair(db, admin, body)
    return Paired(group=IdName(id=group.id, name=group.name))
