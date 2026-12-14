"""Volunteer leaders and volunteer homes (docs/verification.md, "Volunteers"; D-57)."""

import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.area import Area
from app.schemas.church import IdName
from app.schemas.meeting import Meeting

HostStatus = Literal["none", "pending_host", "host"]
GroupName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
# Where the home is: an address or a Google Maps link.
HomeLocation = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]


class LeaderOfferIn(BaseModel):
    """When you are free each week, and how far you will travel from your own area."""

    availability: list[Meeting] = Field(min_length=1, max_length=14)
    area: Area
    travel_km: int = Field(ge=1, le=100)


class LeaderOfferOut(BaseModel):
    id: uuid.UUID
    person: IdName
    availability: list[Meeting]
    area: str
    travel_km: int


class HomeOfferIn(BaseModel):
    """Your home for a home group: where it is, its public area, one weekly time, and how many
    it holds."""

    location: HomeLocation
    area: Area
    slot: Meeting
    capacity: int = Field(default=10, ge=1, le=1000)


class HomeOfferOut(BaseModel):
    id: uuid.UUID
    host: IdName
    host_admitted: bool  # an applicant's home waits until they are admitted
    location: str
    area: str
    slot: Meeting
    capacity: int
    group: IdName | None  # the group meeting there; None while it waits to be paired


class MyVolunteering(BaseModel):
    host_status: HostStatus
    leader_offer: LeaderOfferOut | None
    home_offers: list[HomeOfferOut]


class HomeWithLeaders(BaseModel):
    home: HomeOfferOut
    leader_offer_ids: list[uuid.UUID]  # the open leader offers free at its time


class VolunteerBoard(BaseModel):
    """The open offers of a church, for its ADMIN to pair."""

    leaders: list[LeaderOfferOut]
    homes: list[HomeWithLeaders]


class Pairing(BaseModel):
    leader_offer_id: uuid.UUID
    home_offer_id: uuid.UUID
    group_name: GroupName


class Paired(BaseModel):
    group: IdName
