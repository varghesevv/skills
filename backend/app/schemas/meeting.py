"""When a home group meets, as the API gives and takes it."""

from datetime import time
from typing import Any, Literal, Self

from pydantic import BaseModel, Field, model_validator

Day = Literal["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


class Meeting(BaseModel):
    """One day of the week, from `starts` to `ends` ("19:30" to "21:30"), the same day."""

    day: Day
    starts: time = Field(description="When it starts, 24-hour clock, such as 19:30")
    ends: time = Field(description="When it finishes, after it starts, the same day")

    @model_validator(mode="after")
    def _ends_after_it_starts(self) -> Self:
        if self.ends <= self.starts:
            raise ValueError("ends must be after starts")
        return self


def meeting_of(row: object) -> Meeting | None:
    """The meeting of a home group or a group request, or None when it has none."""
    day = getattr(row, "meeting_day", None)
    starts = getattr(row, "meeting_starts", None)
    ends = getattr(row, "meeting_ends", None)
    if day is None or starts is None or ends is None:
        return None
    return Meeting(day=day, starts=starts, ends=ends)


def set_meeting(row: Any, meeting: Meeting | None) -> None:
    """Set (or clear) the meeting of a home group or a group request."""
    row.meeting_day = meeting.day if meeting else None
    row.meeting_starts = meeting.starts if meeting else None
    row.meeting_ends = meeting.ends if meeting else None
