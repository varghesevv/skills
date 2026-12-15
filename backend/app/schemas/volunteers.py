"""Volunteer leaders and volunteer homes (docs/verification.md, "Volunteers"; D-57)."""

import uuid
from datetime import time
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, StringConstraints, model_validator

from app.schemas.area import Area
from app.schemas.church import IdName
from app.schemas.meeting import Day, Meeting
from app.schemas.pin import Pin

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
    pin: Pin | None = None  # where they live; only the ADMIN and the OWNER see it (D-59)


class LeaderOfferOut(BaseModel):
    id: uuid.UUID
    person: IdName
    availability: list[Meeting]
    area: str
    travel_km: int
    pin: Pin | None = None


class TimeWindow(BaseModel):
    """When a home is free on its days, such as 18:00 to 22:00: wider than a meeting, which its
    group's leader chooses inside it."""

    starts: time = Field(description="From when, 24-hour clock, such as 18:00")
    ends: time = Field(description="Until when, after it starts, the same day")

    @model_validator(mode="after")
    def _ends_after_it_starts(self) -> Self:
        if self.ends <= self.starts:
            raise ValueError("ends must be after starts")
        return self


class HomeOfferIn(BaseModel):
    """Your home for a home group: where it is, its public area, the weekdays and the window of
    time it is free, and how many it holds."""

    location: HomeLocation
    pin: Pin | None = None  # seen by the same people as the location; becomes the group's (D-59)
    area: Area
    days: list[Day] = Field(min_length=1, max_length=7)
    window: TimeWindow
    capacity: int = Field(default=10, ge=1, le=1000)

    @model_validator(mode="after")
    def _each_day_once(self) -> Self:
        if len(set(self.days)) != len(self.days):
            raise ValueError("each day once")
        return self


class HomeOfferOut(BaseModel):
    id: uuid.UUID
    host: IdName
    host_admitted: bool  # an applicant's home waits until they are admitted
    location: str
    pin: Pin | None = None
    area: str
    days: list[Day]  # in the order of the week
    window: TimeWindow
    capacity: int
    group: IdName | None  # the group meeting there; None while it waits to be paired


class MyVolunteering(BaseModel):
    host_status: HostStatus
    leader_offer: LeaderOfferOut | None
    home_offers: list[HomeOfferOut]


class LeaderMatch(BaseModel):
    """A leader free on one of a home's days at a time inside its window: for each such day, the
    meeting the group would start with (the longest overlap that day)."""

    leader_offer_id: uuid.UUID
    meetings: list[Meeting]
    km: float | None = None  # how far the leader lives from the home, when both have a pin


class HomeWithLeaders(BaseModel):
    home: HomeOfferOut
    leaders: list[LeaderMatch]  # the open leader offers free when it is, nearest first


class GroupPin(BaseModel):
    """An open group of the church, for the ADMIN's map."""

    id: uuid.UUID
    name: str
    area: str | None
    pin: Pin


class VolunteerBoard(BaseModel):
    """The open offers of a church, for its ADMIN to pair."""

    leaders: list[LeaderOfferOut]
    homes: list[HomeWithLeaders]
    groups: list[GroupPin] = []  # the church's open groups that have a pin


class Pairing(BaseModel):
    leader_offer_id: uuid.UUID
    home_offer_id: uuid.UUID
    day: Day  # one of the home's days on which the leader is free
    group_name: GroupName


class Paired(BaseModel):
    group: IdName
