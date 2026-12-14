"""Build backend/app/data/communities.geojson from an OpenStreetMap download (decision D-59).

The outlines name the community a pin falls in. Refresh them about once a year:

1. Download Dubai's (and nearby) community outlines from an Overpass server, for example:

   [out:json][timeout:280][bbox:24.75,54.85,25.40,55.70];
   (relation["boundary"="administrative"]["admin_level"~"^(10|11)$"];
    relation["place"~"^(suburb|neighbourhood|quarter)$"];
    way["place"~"^(suburb|neighbourhood|quarter)$"];
    way["boundary"="administrative"]["admin_level"~"^(10|11)$"];);
   out geom;

2. python3 scripts/build_communities.py download.json backend/app/data/communities.geojson

The data is © OpenStreetMap contributors, under the Open Database Licence (ODbL).
"""

import json
import math
import sys

TOLERANCE = 0.0003  # degrees, about 30 metres: plenty to name an area


def _key(p: tuple[float, float]) -> tuple[float, float]:
    return (round(p[0], 7), round(p[1], 7))


def _rings(segments: list[list[tuple[float, float]]]) -> list[list[tuple[float, float]]]:
    """Joins way segments end to end into closed rings; drops what does not close."""
    rings = []
    pending = [s[:] for s in segments if len(s) >= 2]
    while pending:
        ring = pending.pop(0)
        changed = True
        while _key(ring[0]) != _key(ring[-1]) and changed:
            changed = False
            for i, seg in enumerate(pending):
                if _key(seg[0]) == _key(ring[-1]):
                    ring += seg[1:]
                elif _key(seg[-1]) == _key(ring[-1]):
                    ring += seg[::-1][1:]
                elif _key(seg[-1]) == _key(ring[0]):
                    ring = seg[:-1] + ring
                elif _key(seg[0]) == _key(ring[0]):
                    ring = seg[::-1][:-1] + ring
                else:
                    continue
                pending.pop(i)
                changed = True
                break
        if _key(ring[0]) == _key(ring[-1]) and len(ring) >= 4:
            rings.append(ring)
    return rings


def _simplify(points: list[tuple[float, float]]) -> list[tuple[float, float]]:
    """Douglas-Peucker."""
    if len(points) < 3:
        return points
    (x1, y1), (x2, y2) = points[0], points[-1]
    dx, dy = x2 - x1, y2 - y1
    norm = math.hypot(dx, dy)
    far, at = 0.0, 0
    for i in range(1, len(points) - 1):
        x, y = points[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / norm if norm else math.hypot(x - x1, y - y1)
        if d > far:
            far, at = d, i
    if far <= TOLERANCE:
        return [points[0], points[-1]]
    return _simplify(points[: at + 1])[:-1] + _simplify(points[at:])


def _clean(ring: list[tuple[float, float]]) -> list[list[float]] | None:
    # Split the closed ring in two so the ends stay fixed while simplifying.
    half = len(ring) // 2
    small = _simplify(ring[: half + 1])[:-1] + _simplify(ring[half:])
    if len(small) < 4:
        return None
    return [[round(x, 5), round(y, 5)] for x, y in small]


def _area(ring: list[list[float]]) -> float:
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:], strict=False))) / 2


def build(download: dict) -> dict:
    features = []
    seen = set()
    for e in download.get("elements", []):
        tags = e.get("tags") or {}
        name = (tags.get("name:en") or tags.get("name") or "").strip()
        if not name:
            continue
        outers, inners = [], []
        if e["type"] == "way":
            pts = [(g["lon"], g["lat"]) for g in e.get("geometry") or []]
            outers = _rings([pts])
        else:
            segs = {"outer": [], "inner": []}
            for m in e.get("members") or []:
                if m.get("type") == "way" and m.get("geometry"):
                    role = "inner" if m.get("role") == "inner" else "outer"
                    segs[role].append([(g["lon"], g["lat"]) for g in m["geometry"]])
            outers, inners = _rings(segs["outer"]), _rings(segs["inner"])
        polygons = []
        holes = [h for h in (_clean(r) for r in inners) if h]
        for r in outers:
            outer = _clean(r)
            if outer:
                polygons.append([outer, *holes])
        if not polygons:
            continue
        key = (name, round(sum(_area(p[0]) for p in polygons), 6))
        if key in seen:
            continue
        seen.add(key)
        features.append(
            {
                "type": "Feature",
                "properties": {"name": name},
                "geometry": {"type": "MultiPolygon", "coordinates": polygons},
            }
        )
    features.sort(key=lambda f: f["properties"]["name"])
    return {
        "type": "FeatureCollection",
        "attribution": "© OpenStreetMap contributors, ODbL",
        "features": features,
    }


if __name__ == "__main__":
    source, target = sys.argv[1], sys.argv[2]
    with open(source, encoding="utf-8") as f:
        out = build(json.load(f))
    with open(target, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"), ensure_ascii=False)
        f.write("\n")
    print(f"{len(out['features'])} communities")
