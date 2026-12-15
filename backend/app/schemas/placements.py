import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class PlacementRow(BaseModel):
    """Someone who joined without choosing a group and asks the church's leaders to place them."""

    id: uuid.UUID
    full_name: str
    area: str  # where they live, in their own few words; never an address
    introduction: str | None
    requested_status: Literal["searcher", "provider"] | None
    created_at: datetime


class PlacementList(BaseModel):
    items: list[PlacementRow]
    total: int


class Placed(BaseModel):
    """The person is now a PENDING applicant in the leader's group."""

    id: uuid.UUID
    home_group: uuid.UUID
