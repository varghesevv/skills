"""Setting Skills up from the initial config, and the verification conditions (story S100)."""

import uuid
from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from app.schemas.auth import Email, Mobile, NewPassword, PersonName

MAX_CONDITIONS = 20

SetupCode = Annotated[str, StringConstraints(strip_whitespace=True, min_length=4, max_length=40)]
ConditionWording = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)
]


class SetupCodeRequest(BaseModel):
    code: SetupCode


class SetupPerson(BaseModel):
    """Someone named in the initial config, with the placeholder details from the file."""

    id: uuid.UUID
    # The OWNER is the church's ADMIN; a host is a member in whose home their group meets.
    role: Literal["owner", "verifier", "host"]
    home_group: str  # the group they belong to
    leads: str | None  # the group they lead, if any
    name: str
    email: str
    mobile_number: str


class SetupView(BaseModel):
    church: str
    people: list[SetupPerson]  # the OWNER first
    # The default wording, in order (D-66): for everyone admitted, and the extra ones for providers.
    searcher_conditions: list[str]
    provider_conditions: list[str]


class SetupPersonDetails(BaseModel):
    id: uuid.UUID
    name: PersonName
    email: Email
    mobile_number: Mobile


class SetupOwnerDetails(BaseModel):
    name: PersonName
    email: Email
    mobile_number: Mobile
    password: NewPassword


class SetupRequest(BaseModel):
    code: SetupCode
    owner: SetupOwnerDetails
    # Everyone else in the file, each once: their real name, email and mobile number.
    people: Annotated[list[SetupPersonDetails], Field(max_length=200)]
    searcher_conditions: Annotated[
        list[ConditionWording], Field(min_length=1, max_length=MAX_CONDITIONS)
    ]
    provider_conditions: Annotated[list[ConditionWording], Field(max_length=MAX_CONDITIONS)] = []


class VerificationConditionOut(BaseModel):
    # searcher: for everyone admitted; provider: the extra ones for PROVIDER and above (D-66).
    applies_to: Literal["searcher", "provider"]
    position: int  # within its list
    wording: str


class VerificationConditionList(BaseModel):
    items: list[VerificationConditionOut]
