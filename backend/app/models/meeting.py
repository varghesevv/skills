"""When a home group meets: one day of the week, from a start time to a finish time.

Shared by home groups and the requests to start one (the request's meeting becomes the group's).
"""

from datetime import time

from sqlalchemy import CheckConstraint, String, Time
from sqlalchemy.orm import Mapped, mapped_column

DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")

# All three or none, a real day, and the finish after the start (a meeting ends on its day).
MEETING_CHECK = (
    "(meeting_day IS NULL AND meeting_starts IS NULL AND meeting_ends IS NULL) OR "
    "(meeting_day IN ('monday','tuesday','wednesday','thursday','friday','saturday','sunday') "
    "AND meeting_starts IS NOT NULL AND meeting_ends IS NOT NULL "
    "AND meeting_ends > meeting_starts)"
)


def meeting_constraint() -> CheckConstraint:
    return CheckConstraint(MEETING_CHECK, name="meeting_valid")


class MeetingColumns:
    """The day and times; none set for a group from before groups gave them."""

    meeting_day: Mapped[str | None] = mapped_column(String(9))
    meeting_starts: Mapped[time | None] = mapped_column(Time)
    meeting_ends: Mapped[time | None] = mapped_column(Time)
