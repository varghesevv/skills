import uuid
from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import AwareDatetime
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.core.errors import ApiError
from app.models.church import Person
from app.schemas.common import Page, Pagination, pagination
from app.schemas.search import SearchResult
from app.services import app_config
from app.services.search import NearPoint, SearchFilters, SortKey, search_freelancers

router = APIRouter(prefix="/search", tags=["search"])

Searcher = Annotated[Person, Depends(current_person("searcher"))]
Names = Annotated[list[str] | None, Query(max_length=20)]
# The distances a searcher can choose around their pin, in km (decision of 2026-12-17, story S115).
RADIUS_CHOICES_KM = (5, 10, 25, 50, 100)


@router.get("/freelancers")
def search(
    _: Searcher,
    db: Session = Depends(get_session),
    paging: Pagination = Depends(pagination),
    skill: Names = None,
    skill_match: Literal["any", "all"] = "any",
    skill_level: Annotated[str | None, Query(max_length=100)] = None,
    language: Names = None,
    timing: Names = None,
    max_rate: Annotated[Decimal | None, Query(ge=0)] = None,
    currency: Annotated[str | None, Query(min_length=3, max_length=3)] = None,
    negotiable: bool = False,
    available_from: AwareDatetime | None = None,
    available_to: AwareDatetime | None = None,
    church_id: uuid.UUID | None = None,
    home_group_id: uuid.UUID | None = None,
    min_rating: Annotated[float | None, Query(ge=1, le=5)] = None,
    name: Annotated[str | None, Query(max_length=100)] = None,
    near_lat: Annotated[float | None, Query(ge=-90, le=90)] = None,
    near_lng: Annotated[float | None, Query(ge=-180, le=180)] = None,
    radius_km: Annotated[int | None, Query(ge=5, le=100)] = None,
    sort: SortKey = "newest",
) -> Page[SearchResult]:
    """Find providers: open accounts of PROVIDER or above with at least one skill."""
    # Every price is in the one currency of Skills: a highest rate is in it unless one is named.
    if max_rate is not None and currency is None:
        currency = app_config.currency()
    if (available_from is None) != (available_to is None):
        raise ApiError(
            422, "availability_range", "available_from and available_to must be given together"
        )
    start: datetime | None = available_from
    end: datetime | None = available_to
    if start is not None and end is not None and start >= end:
        raise ApiError(422, "availability_range", "available_from must be before available_to")
    near_given = [near_lat is not None, near_lng is not None, radius_km is not None]
    if any(near_given) and not all(near_given):
        raise ApiError(
            422, "location_incomplete", "near_lat, near_lng and radius_km must be given together"
        )
    if radius_km is not None and radius_km not in RADIUS_CHOICES_KM:
        raise ApiError(422, "radius_choice", "radius_km must be 5, 10, 25, 50 or 100")
    near = (
        NearPoint(near_lat, near_lng, float(radius_km))
        if near_lat is not None and near_lng is not None and radius_km is not None
        else None
    )
    if sort == "distance" and near is None:
        raise ApiError(422, "location_incomplete", "sort=distance needs a location and radius")
    filters = SearchFilters(
        skills=skill or [],
        skill_match=skill_match,
        skill_level=skill_level,
        languages=language or [],
        timings=timing or [],
        max_rate=max_rate,
        currency=currency,
        negotiable=negotiable,
        available_from=start,
        available_to=end,
        church_id=church_id,
        home_group_id=home_group_id,
        min_rating=min_rating,
        name=name,
        near=near,
        sort=sort,
    )
    return search_freelancers(db, filters, paging)
