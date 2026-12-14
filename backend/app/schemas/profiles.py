import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import AwareDatetime, BaseModel, Field, StringConstraints, model_validator

from app.schemas.auth import Mobile, PersonName
from app.schemas.church import IdName
from app.schemas.common import LabelOut
from app.schemas.pin import Pin

# ---- freelancer -------------------------------------------------------------------------


class FreelancerUpdate(BaseModel):
    """Replaces the editable profile fields (PUT)."""

    full_name: PersonName | None = None  # left unchanged when omitted
    mobile_number: Mobile
    whatsapp_availability: bool = False
    nationality: Annotated[str, Field(max_length=100)] | None = None
    primary_language: Annotated[str, Field(max_length=100)] | None = None
    rate_per_hour: Annotated[Decimal, Field(ge=0, max_digits=10, decimal_places=2)] | None = None
    # Ignored: a rate is always in the currency of Skills (`currency` in GET /app/config).
    rate_currency: str | None = None
    is_rate_negotiable: bool = False
    # A few words about themselves; searchers see it (D-62). Left unchanged when omitted; null or
    # blank clears it.
    about_me: Annotated[str, Field(max_length=500)] | None = None
    # Where they do business; searchers see it (D-61). Left unchanged when omitted; null or
    # blank clears it.
    business_address: Annotated[str, Field(max_length=300)] | None = None
    # How far they will travel for work, in kilometres. Left unchanged when omitted; null clears it.
    travel_radius_km: Annotated[int, Field(ge=1, le=500)] | None = None
    # Roughly where they are based; seen only by them, the ADMIN and the OWNER (D-60). Left
    # unchanged when omitted; null clears it.
    pin: Pin | None = None


class FreelancerLabelOut(BaseModel):
    label: LabelOut
    level: LabelOut | None = None  # only for skills


class FreelancerMe(BaseModel):
    id: uuid.UUID
    full_name: str | None
    email: str
    mobile_number: str
    whatsapp_availability: bool
    nationality: str | None
    primary_language: str | None
    rate_per_hour: float | None
    rate_currency: str | None
    is_rate_negotiable: bool
    about_me: str | None
    business_address: str | None
    travel_radius_km: int | None
    pin: Pin | None
    labels: list[FreelancerLabelOut]
    created_at: datetime


class LabelSelection(BaseModel):
    label_id: uuid.UUID
    level_label_id: uuid.UUID | None = None  # a skill_level label, only for skill labels


class LabelsUpdate(BaseModel):
    labels: list[LabelSelection]


class UnavailabilityIn(BaseModel):
    unavailable_from: AwareDatetime
    unavailable_to: AwareDatetime

    @model_validator(mode="after")
    def _from_before_to(self) -> Self:
        if self.unavailable_from >= self.unavailable_to:
            raise ValueError("unavailable_from must be before unavailable_to")
        return self


class UnavailabilityOut(BaseModel):
    id: uuid.UUID
    unavailable_from: datetime
    unavailable_to: datetime


class PublicRating(BaseModel):
    """A rating as others see it. The rater is not shown."""

    rating: int
    comment: str | None
    rated_on: datetime


class GivenRating(BaseModel):
    """A rating a person gave, with the provider's name so they can recognise it."""

    id: uuid.UUID
    provider_id: uuid.UUID
    provider_name: str | None
    rating: int
    comment: str | None
    rated_on: datetime
    updated_at: datetime | None


class FreelancerPublic(BaseModel):
    """What a SEARCHER or above sees of a provider. Never the email or the mobile number."""

    id: uuid.UUID
    full_name: str | None
    whatsapp_availability: bool
    nationality: str | None
    primary_language: str | None
    rate_per_hour: float | None
    rate_currency: str | None
    is_rate_negotiable: bool
    about_me: str | None
    business_address: str | None
    travel_radius_km: int | None
    labels: list[FreelancerLabelOut]
    average_rating: float | None
    rating_count: int
    church: IdName
    home_group: IdName
    unavailable: list[UnavailabilityOut]  # upcoming periods
    my_rating: GivenRating | None = None  # only for the person who rated this provider


class RatingCreate(BaseModel):
    provider_id: uuid.UUID
    rating: Annotated[int, Field(ge=1, le=5)]
    comment: Annotated[str, Field(max_length=2000)] | None = None


class RatingUpdate(BaseModel):
    rating: Annotated[int, Field(ge=1, le=5)]
    comment: Annotated[str, Field(max_length=2000)] | None = None


# ---- labels -----------------------------------------------------------------------------


class LabelCreate(BaseModel):
    label_name: Annotated[str, Field(min_length=1, max_length=100)]
    label_type: Literal["skill", "language", "timing", "skill_level"]


class SkillSuggestionIn(BaseModel):
    """A skill the provider cannot find in the list (decision D-63)."""

    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]


class SkillSuggestionOut(BaseModel):
    id: uuid.UUID
    name: str
    created_at: AwareDatetime


class SkillSuggestionWaiting(SkillSuggestionOut):
    """A suggestion as the OWNER sees it: who made it, and in which church."""

    person: IdName
    church: IdName


class SkillApproval(BaseModel):
    """The name to add the skill under, if the OWNER corrects it; else the suggested one."""

    label_name: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=100)]
        | None
    ) = None


class LabelUpdate(BaseModel):
    label_name: Annotated[str, Field(min_length=1, max_length=100)] | None = None
    is_active: bool | None = None


class RevealRequest(BaseModel):
    """Why and how a work host asks for a mobile number. Both fields are hints for reports."""

    channel: Literal["dial", "show"]  # dial: the phone's dialler opens; show: shown on screen
    source: Literal["search", "detail"]  # the page the request came from
    searched_skills: list[Annotated[str, StringConstraints(max_length=100)]] = Field(
        default_factory=list, max_length=10
    )


class RevealedMobile(BaseModel):
    mobile_number: str
