import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.area import Area
from app.schemas.church import IdName
from app.schemas.meeting import Meeting

GroupName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
# Where the group will meet: a Google Maps link (or an address or place name).
GroupLocation = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]


# How many a home group can hold, its leader and applicants included.
Capacity = Annotated[int, Field(ge=1, le=1000)]
DEFAULT_CAPACITY = 10  # offered when a group is asked for; the requester may change it


class GroupRequestCreate(BaseModel):
    group_name: GroupName
    location: GroupLocation
    area: Area  # its public area; becomes the group's
    capacity: Capacity = DEFAULT_CAPACITY  # becomes the group's capacity
    meeting: Meeting  # when it will meet; becomes the group's
    # An ADMIN or the OWNER who lead a group now and start another at once: who leads the old one.
    successor_id: uuid.UUID | None = None
    # The ADMIN (the OWNER in their own church) may start the group for a member of their church
    # instead: that member moves in and leads it (decision D-55). Not with `successor_id`.
    leader_id: uuid.UUID | None = None


class GroupRequestOut(BaseModel):
    id: uuid.UUID
    group_name: str
    location: str | None  # where the group will meet; older requests have none
    capacity: int | None = None  # how many it will hold; older requests have none
    area: str | None = None  # its public area; older requests have none
    meeting: Meeting | None = None  # when it will meet; older requests have none
    church: IdName
    requester: IdName
    state: Literal["open", "approved", "declined"]
    created_at: datetime
    # The requester leads a home group now (they came to lead one after asking): approving is
    # refused until they have stepped down from it.
    requester_leads_a_group: bool
    # The open group the requester belongs to now: whose members may lead it if they leave it.
    requester_group: IdName | None = None


class GroupRequestList(BaseModel):
    items: list[GroupRequestOut]
    total: int


class GroupRequestCreated(BaseModel):
    """The request, or for an ADMIN or the OWNER the group, started at once."""

    request: GroupRequestOut
    group: IdName | None


class GroupStarted(BaseModel):
    group: IdName
