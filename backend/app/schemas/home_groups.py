import uuid
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.area import Area
from app.schemas.church import IdName
from app.schemas.meeting import Meeting
from app.schemas.pin import Pin


class LeaderChange(BaseModel):
    """Replace the leader of a home group, or hand it on.

    `former_leader_status` is what a stepping-down VERIFIER becomes (`provider` or `searcher`), or
    `keep` for an ADMIN or the OWNER handing on their own group.
    """

    successor_id: uuid.UUID
    former_leader_status: Literal["provider", "searcher", "keep"]


class LeaderChanged(BaseModel):
    group: IdName
    leader: IdName


class AdminChange(BaseModel):
    """Replace the ADMIN of a church (the OWNER's own church changes only by a handover)."""

    successor_id: uuid.UUID  # a member of the church; becomes its ADMIN directly
    former_admin_status: Literal["provider", "searcher"]
    # No leader is named for a group the old ADMIN leads: they keep leading it, as a VERIFIER.
    # The OWNER does not appoint home group leaders (D-56); the new ADMIN may later.


class AdminChanged(BaseModel):
    church: IdName
    admin: IdName
    former_admin_keeps_leading: bool


class GroupClose(BaseModel):
    """The leader closes their own group, being its last member, by moving into another group."""

    move_to_group_id: uuid.UUID
    # `provider` or `searcher` for a VERIFIER (who no longer leads), `keep` for an ADMIN or OWNER.
    former_leader_status: Literal["provider", "searcher", "keep"]


class GroupClosed(BaseModel):
    closed_group: IdName
    joined_group: IdName
    status: str


class LocationChange(BaseModel):
    """Where the group meets: an address, place name or Google Maps link; empty clears it."""

    location: str | None = Field(default=None, max_length=500)

    @field_validator("location")
    @classmethod
    def _trim(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        return value or None


class PinChange(BaseModel):
    """Where the group meets on a map; null clears it. Seen by the same people as the location
    (decision D-59)."""

    pin: Pin | None = None


class AreaChange(BaseModel):
    """The area the group meets in, in a few words; public, unlike the location. Every group
    advertises one, so it cannot be cleared."""

    area: Area


class GroupLocation(BaseModel):
    location: str | None
    pin: Pin | None = None  # seen by the same people as the location
    community: str | None = None  # the community the pin falls in; public
    area: str | None = None  # public: shown to anyone choosing a group
    meeting: Meeting | None = None  # when it meets; public. None: not set yet
    can_edit: bool  # the caller is the group's leader
    capacity: int | None = None  # the most it holds, leader and applicants included; null: no limit
    places_left: int | None = None  # how many more it can take; null: no limit


class CapacityChange(BaseModel):
    """How many the group holds, its leader and applicants included. Lowering it below the people
    already in it removes nobody: the group just takes nobody new until people leave."""

    capacity: int = Field(ge=1, le=1000)
