"""Finding where an address is on a map, for a provider's pin (decision D-61).

The address goes to OpenStreetMap's Nominatim search, the same project the map tiles come from.
Its usage policy asks for at most one request a second and a User-Agent that names the
application, so requests are spaced out here and carry no personal detail. In CI nothing is
sent, so the tests never reach the network.
"""

import logging
import threading
import time

import httpx

from app.core.config import get_settings
from app.schemas.pin import Pin

log = logging.getLogger(__name__)

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "Skills/1.0 (church skills directory)"
_MIN_GAP_SECONDS = 1.0
_lock = threading.Lock()
_last_request = 0.0


def find_place(address: str) -> Pin | None:
    """Where the address most likely is, or None when it cannot be found or the search fails."""
    query = " ".join(address.split())
    if not query or get_settings().environment == "ci":
        return None
    global _last_request
    with _lock:
        wait = _last_request + _MIN_GAP_SECONDS - time.monotonic()
        if wait > 0:
            time.sleep(wait)
        _last_request = time.monotonic()
        try:
            response = httpx.get(
                NOMINATIM_URL,
                params={"q": query, "format": "jsonv2", "limit": 1},
                headers={"User-Agent": USER_AGENT},
                timeout=5.0,
            )
            response.raise_for_status()
            found = response.json()
        except (httpx.HTTPError, ValueError):
            log.warning("address search failed")
            return None
    if not found:
        return None
    try:
        return Pin(lat=float(found[0]["lat"]), lng=float(found[0]["lon"]))
    except (KeyError, TypeError, ValueError):
        return None
