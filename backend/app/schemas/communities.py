"""Communities, named from their outlines on the server (decision D-59)."""

from pydantic import BaseModel


class CommunityAt(BaseModel):
    community: str | None  # null: the pin is in no known community; the person types their area


class CommunityOutline(BaseModel):
    name: str
    # Each polygon: an outer ring, then any holes; each ring a list of [longitude, latitude].
    polygons: list[list[list[tuple[float, float]]]]


class CommunityOutlines(BaseModel):
    items: list[CommunityOutline]
    attribution: str = "© OpenStreetMap contributors"
