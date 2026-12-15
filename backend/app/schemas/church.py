import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, Field, SecretStr, field_validator

from app.schemas.auth import Mobile, PersonName
from app.schemas.meeting import Meeting


class ChurchSummary(BaseModel):
    id: uuid.UUID
    name: str


class ChurchList(BaseModel):
    items: list[ChurchSummary]


class HomeGroupSummary(BaseModel):
    id: uuid.UUID
    name: str
    leader_name: str  # a name is needed to choose a group; nothing else about the leader
    area: str | None = None  # the public area it meets in; never the exact location
    # The community its pin falls in, for the map of groups; never the pin itself (D-59).
    community: str | None = None
    meeting: Meeting | None = None  # the day and times it meets; public
    # How many more people it can take; null: no limit. A full group (0) cannot be chosen.
    places_left: int | None = None


class HomeGroupList(BaseModel):
    items: list[HomeGroupSummary]


class NameRef(BaseModel):
    name: str


class IdName(BaseModel):
    id: uuid.UUID
    name: str


class PersonMeResponse(BaseModel):
    """The calling person, as `GET /me` shows them (the status is never in the token)."""

    user_type: Literal["person"] = "person"  # tells this answer from the older MeResponse
    id: uuid.UUID
    full_name: str
    email: str
    mobile_number: str
    status: str
    requested_status: str | None
    church: IdName
    home_group: IdName | None  # none for a revoked person, or one waiting to be placed
    placement_area: str | None = None  # while waiting to be placed: the area they gave
    leader: NameRef | None  # the leader of the home group
    status_set_by: NameRef | None  # none for a new applicant
    flagged_for_recheck: bool
    # A searcher whose leader confirmed the provider conditions: a Christian searcher (D-67).
    testimony_confirmed: bool = False
    vouch_count: Annotated[int, Field(ge=0)]  # live vouches received
    # Beside the status (decision D-57): "pending_host" with a home offered, "host" while a group
    # meets in their home.
    host_status: Literal["none", "pending_host", "host"] = "none"


class CloseAccountRequest(BaseModel):
    # Not length-checked: a wrong password is a normal refusal, not a validation hint.
    password: Annotated[SecretStr, Field(max_length=1024)]


class PersonUpdate(BaseModel):
    full_name: PersonName | None = None
    mobile_number: Mobile | None = None

    @field_validator("full_name", "mobile_number", mode="before")
    @classmethod
    def _not_blank(cls, value: object) -> object:
        # An explicit null would clear a required field; leaving the key out keeps the value.
        if value is None:
            raise ValueError("must not be null; leave the field out to keep it")
        return value
