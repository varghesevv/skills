"""The community a pin falls in, such as "Al Barsha 1" (decision D-59).

Named from outlines kept with the server (app/data/communities.geojson, from OpenStreetMap,
© OpenStreetMap contributors, ODbL), so a pin is never sent outside Skills to be named. A pin in
no known community has none, and the person types their area.
"""

import json
from dataclasses import dataclass
from functools import cache
from pathlib import Path
from typing import Any

from app.schemas.pin import Pin

DATA = Path(__file__).resolve().parent.parent / "data" / "communities.geojson"

Ring = list[tuple[float, float]]  # (lng, lat) points; the last joins the first


@dataclass(frozen=True)
class Community:
    name: str
    polygons: list[list[Ring]]  # each: an outer ring, then any holes
    box: tuple[float, float, float, float]  # min lng, min lat, max lng, max lat
    size: float  # in square degrees: where outlines overlap, the smallest names the pin

    def holds(self, lng: float, lat: float) -> bool:
        x0, y0, x1, y1 = self.box
        if not (x0 <= lng <= x1 and y0 <= lat <= y1):
            return False
        for outer, *holes in self.polygons:
            if _inside(outer, lng, lat) and not any(_inside(h, lng, lat) for h in holes):
                return True
        return False


def _inside(ring: Ring, x: float, y: float) -> bool:
    """Ray casting: a point is inside when a ray from it crosses the ring an odd number of
    times."""
    inside = False
    j = len(ring) - 1
    for i, (xi, yi) in enumerate(ring):
        xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def _polygons(geometry: dict[str, Any]) -> list[list[Ring]]:
    kind = geometry.get("type")
    coords = geometry.get("coordinates") or []
    shapes = [coords] if kind == "Polygon" else coords if kind == "MultiPolygon" else []
    return [[[(float(p[0]), float(p[1])) for p in ring] for ring in shape] for shape in shapes]


def parse(collection: dict[str, Any]) -> list[Community]:
    out = []
    for feature in collection.get("features", []):
        name = str((feature.get("properties") or {}).get("name") or "").strip()
        polygons = _polygons(feature.get("geometry") or {})
        if not name or not polygons:
            continue
        points = [p for shape in polygons for p in shape[0]]
        box = (
            min(p[0] for p in points),
            min(p[1] for p in points),
            max(p[0] for p in points),
            max(p[1] for p in points),
        )
        size = sum(_size(shape[0]) for shape in polygons)
        out.append(Community(name=name, polygons=polygons, box=box, size=size))
    # The most precise first: "Springs 3" rather than "The Springs" it lies in.
    return sorted(out, key=lambda c: c.size)


def _size(ring: Ring) -> float:
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:], strict=False))) / 2


@cache
def known(path: Path = DATA) -> tuple[Community, ...]:
    """The outlines, read once. None when the file is missing (a pin then names nothing)."""
    if not path.exists():
        return ()
    return tuple(parse(json.loads(path.read_text(encoding="utf-8"))))


def community_at(pin: Pin | None, communities: tuple[Community, ...] | None = None) -> str | None:
    if pin is None:
        return None
    for community in known() if communities is None else communities:
        if community.holds(pin.lng, pin.lat):
            return community.name
    return None


def outlines(names: set[str], communities: tuple[Community, ...] | None = None) -> list[Community]:
    return [c for c in (known() if communities is None else communities) if c.name in names]
