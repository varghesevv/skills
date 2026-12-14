"""A place on a map: a latitude and a longitude in WGS 84 degrees (decision D-59).

Shared by home groups, home offers and leader offers. Both are set or neither.
"""

from sqlalchemy import CheckConstraint, Float
from sqlalchemy.orm import Mapped, mapped_column

PIN_CHECK = (
    "(pin_lat IS NULL AND pin_lng IS NULL) OR "
    "(pin_lat BETWEEN -90 AND 90 AND pin_lng BETWEEN -180 AND 180)"
)


def pin_constraint() -> CheckConstraint:
    return CheckConstraint(PIN_CHECK, name="pin_valid")


class PinColumns:
    """Where it is on a map; none set when no pin was dropped."""

    pin_lat: Mapped[float | None] = mapped_column(Float)
    pin_lng: Mapped[float | None] = mapped_column(Float)
