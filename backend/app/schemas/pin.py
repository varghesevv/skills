"""A place on a map (decision D-59): latitude and longitude in WGS 84 degrees."""

import math
from typing import Protocol

from pydantic import BaseModel, Field


class Pin(BaseModel):
    lat: float = Field(ge=-90, le=90, description="Latitude in degrees, such as 25.2048")
    lng: float = Field(ge=-180, le=180, description="Longitude in degrees, such as 55.2708")


class HasPin(Protocol):
    pin_lat: float | None
    pin_lng: float | None


def pin_of(row: HasPin) -> Pin | None:
    if row.pin_lat is None or row.pin_lng is None:
        return None
    return Pin(lat=row.pin_lat, lng=row.pin_lng)


def set_pin(row: HasPin, pin: Pin | None) -> None:
    row.pin_lat = pin.lat if pin else None
    row.pin_lng = pin.lng if pin else None


def km_between(a: Pin, b: Pin) -> float:
    """The distance over the earth's surface, in kilometres, to one decimal place."""
    lat1, lat2 = math.radians(a.lat), math.radians(b.lat)
    dlat = lat2 - lat1
    dlng = math.radians(b.lng - a.lng)
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    return round(2 * 6371.0 * math.asin(math.sqrt(h)), 1)
