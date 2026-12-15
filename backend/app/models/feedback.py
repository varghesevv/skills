import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin

FEEDBACK_KINDS = ("bug", "missing", "idea")
FEEDBACK_STATUSES = ("new", "planned", "done", "wont")


class Feedback(UUIDPrimaryKeyMixin, Base):
    """What a member says about the site itself: a bug, a missing feature or an idea (decision
    D-65). Only the OWNER reads it; they mark it new, planned, done or won't do, and the sender
    is told. It is kept when the sender leaves, with an empty name, like the log of views (D-40).
    """

    __tablename__ = "feedback"

    person_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("people.id", ondelete="CASCADE"))
    kind: Mapped[str] = mapped_column(String(10))
    text: Mapped[str] = mapped_column(String(2000))
    # The page the sender was on, so a bug says where it happened.
    page: Mapped[str | None] = mapped_column(String(200))
    status: Mapped[str] = mapped_column(String(10), default="new", server_default="new")
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        CheckConstraint("kind in ('bug', 'missing', 'idea')", name="kind"),
        CheckConstraint("status in ('new', 'planned', 'done', 'wont')", name="status"),
        Index(None, "person_id"),
        Index(None, "status"),
    )
