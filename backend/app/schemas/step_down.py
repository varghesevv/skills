import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.church import IdName


class StepDownAsk(BaseModel):
    """A VERIFIER asks the ADMIN of their church to appoint who leads their group from now on."""

    reason: str | None = Field(default=None, max_length=500)


class StepDownAppoint(BaseModel):
    """The ADMIN (or the OWNER) appoints the successor: a member of the group, or a member of
    another group of the church who moves in to lead it."""

    successor_id: uuid.UUID
    # What the leader stepping down becomes; they stay in the group.
    former_leader_status: Literal["provider", "searcher"] = "provider"


class StepDownOut(BaseModel):
    id: uuid.UUID
    leader: IdName
    group: IdName
    church: IdName
    reason: str | None
    created_at: datetime


class StepDownCurrent(BaseModel):
    """The leader's open request, if there is one."""

    request: StepDownOut | None


class StepDownList(BaseModel):
    """The open requests the ADMIN (or the OWNER) decides, oldest first."""

    items: list[StepDownOut]
