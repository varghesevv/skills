"""Setting Skills up from the initial config (story S100, docs/verification.md "Creating a church").

`InitialSetup` is one row, written when the structure of `initial.json` is created on an empty
installation. It holds the hash of the one-time setup code (never the code) until the OWNER
completes setup on the setup page. `VerificationCondition` is the list of conditions a verifier
ticks before Admit: the default wording comes from the file, the OWNER confirms or edits it during
setup, and it is fixed after that.
"""

from datetime import datetime

from sqlalchemy import CheckConstraint, Integer, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDPrimaryKeyMixin


class InitialSetup(Base):
    __tablename__ = "initial_setup"

    # There is only ever one row.
    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    # Hash of the current one-time setup code; NULL once setup is complete.
    code_hash: Mapped[str | None] = mapped_column(Text)
    code_created_at: Mapped[datetime | None] = mapped_column()
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())
    completed_at: Mapped[datetime | None] = mapped_column()

    __table_args__ = (
        CheckConstraint("id = 1", name="single_row"),
        # A code while setup is open, none once it is complete.
        CheckConstraint("(code_hash IS NULL) = (completed_at IS NOT NULL)", name="code_until_done"),
    )


class VerificationCondition(UUIDPrimaryKeyMixin, Base):
    __tablename__ = "verification_conditions"

    position: Mapped[int] = mapped_column(Integer)  # 1, 2, 3 ... the order they are shown in
    wording: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(server_default=func.now())

    __table_args__ = (
        UniqueConstraint("position"),
        CheckConstraint("position >= 1", name="position_positive"),
        CheckConstraint("length(btrim(wording)) between 1 and 500", name="wording_length"),
    )
