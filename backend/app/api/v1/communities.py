"""The community a pin falls in, and the outlines of communities (decision D-59).

Public, like the list of a church's groups: the join form has no account yet, and the outlines
are open map data. A pin sent here is only looked up: it is never stored or sent elsewhere.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from app.api.v1.churches import _limit
from app.core.config import Settings, get_settings
from app.schemas.communities import CommunityAt, CommunityOutline, CommunityOutlines
from app.schemas.pin import Pin
from app.services.communities import community_at, outlines

router = APIRouter(prefix="/communities", tags=["communities"])


@router.get("/at")
def at(
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
    lat: Annotated[float, Query(ge=-90, le=90)],
    lng: Annotated[float, Query(ge=-180, le=180)],
) -> CommunityAt:
    """The community a pin falls in, such as "Al Barsha 1"; `null` when it is in none we know."""
    _limit(request, settings)
    return CommunityAt(community=community_at(Pin(lat=lat, lng=lng)))


@router.get("/outlines")
def outlines_of(
    request: Request,
    settings: Annotated[Settings, Depends(get_settings)],
    name: Annotated[list[str], Query(max_length=200)],
) -> CommunityOutlines:
    """The outlines of the named communities, to shade them on a map. Unknown names are left
    out."""
    _limit(request, settings)
    return CommunityOutlines(
        items=[CommunityOutline(name=c.name, polygons=c.polygons) for c in outlines(set(name))]
    )
