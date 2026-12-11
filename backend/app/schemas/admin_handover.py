import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.church import IdName


class AdminHandoverAsk(BaseModel):
    """An ADMIN asks the OWNER to let them hand over, naming who takes over."""

    new_admin_id: uuid.UUID  # a member (SEARCHER or above) of the ADMIN's church
    # If the ADMIN leads a home group with others in it: the member of it who leads it from now
    # on (it may be the new ADMIN). An ADMIN alone in their group keeps leading it, as a VERIFIER.
    successor_leader_id: uuid.UUID | None = None
    # What the ADMIN becomes.
    former_admin_status: Literal["provider", "searcher"] = "provider"
    reason: str | None = Field(default=None, max_length=500)


class AdminHandoverOut(BaseModel):
    id: uuid.UUID
    admin: IdName
    church: IdName
    new_admin: IdName
    successor_leader: IdName | None
    former_admin_status: str
    reason: str | None
    created_at: datetime


class AdminHandoverCurrent(BaseModel):
    """The ADMIN's open request, if there is one."""

    request: AdminHandoverOut | None


class AdminHandoverList(BaseModel):
    """The open requests the OWNER decides, oldest first."""

    items: list[AdminHandoverOut]
