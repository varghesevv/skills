"""Finding an address on a map, so a provider's pin follows their business address (D-61)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.deps import current_person
from app.models.church import Person
from app.schemas.pin import Pin
from app.services.geocoding import find_place

router = APIRouter(prefix="/places", tags=["places"])

ProviderOrAbove = Annotated[Person, Depends(current_person("provider"))]


@router.get("/find")
def find(_: ProviderOrAbove, q: Annotated[str, Query(min_length=3, max_length=300)]) -> Pin | None:
    """Where an address most likely is on a map; null when it cannot be found."""
    return find_place(q)
