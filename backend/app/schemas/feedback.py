import uuid
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, StringConstraints

from app.schemas.church import IdName

FeedbackKind = Literal["bug", "missing", "idea"]
FeedbackStatus = Literal["new", "planned", "done", "wont"]


class FeedbackIn(BaseModel):
    """A bug, a missing feature or an idea about the site, and the page it is about."""

    kind: FeedbackKind
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=2000)]
    page: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None


class FeedbackOut(BaseModel):
    id: uuid.UUID
    kind: FeedbackKind
    text: str
    page: str | None
    status: FeedbackStatus
    created_at: datetime
    updated_at: datetime


class FeedbackRead(FeedbackOut):
    """Feedback as the OWNER reads it: who sent it, and from which church. A sender who has left
    has an empty name."""

    person: IdName
    church: IdName


class FeedbackList(BaseModel):
    items: list[FeedbackRead]
    total: int


class FeedbackStatusIn(BaseModel):
    status: FeedbackStatus
