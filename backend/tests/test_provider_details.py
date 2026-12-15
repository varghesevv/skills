"""A provider's place and words: the pin (D-60), how far they travel, their business address
with its map lookup (D-61), and About me (D-62).

Each is set from the provider's own profile, kept when a save leaves it out, shown to everyone
who sees the profile, and cleared when the account is closed.
"""

from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.api.v1 import places
from app.schemas.pin import Pin
from app.services import geocoding
from tests.api_helpers import API
from tests.test_admission import headers_of
from tests.test_close_account import close
from tests.test_person_auth import Member, add_member
from tests.trust_helpers import World

pytestmark = pytest.mark.db

BARSHA = {"lat": 25.112, "lng": 55.2}


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def put_profile(client: TestClient, who: Member, **fields: Any) -> Any:
    body = {"mobile_number": who.person.mobile_number, **fields}
    return client.put(f"{API}/freelancers/me", json=body, headers=headers_of(client, who))


def own(client: TestClient, who: Member) -> dict[str, Any]:
    body: dict[str, Any] = client.get(
        f"{API}/freelancers/me", headers=headers_of(client, who)
    ).json()
    return body


def test_a_provider_sets_their_pin_radius_address_and_about_me(
    client: TestClient, world: World
) -> None:
    member = add_member(world, "provider", mobile_number="+971500000301")
    response = put_profile(
        client,
        member,
        pin=BARSHA,
        travel_radius_km=15,
        business_address="  Office 12, Al Barsha 1, Dubai ",
        about_me=" I clean homes and offices. ",
    )
    assert response.status_code == 200, response.text
    body = own(client, member)
    assert body["pin"] == BARSHA
    assert body["travel_radius_km"] == 15
    assert body["business_address"] == "Office 12, Al Barsha 1, Dubai"
    assert body["about_me"] == "I clean homes and offices."


def test_each_is_kept_when_a_save_leaves_it_out(client: TestClient, world: World) -> None:
    member = add_member(world, "provider", mobile_number="+971500000302")
    put_profile(
        client,
        member,
        pin=BARSHA,
        travel_radius_km=20,
        business_address="Al Barsha 1",
        about_me="Hello",
    )
    assert put_profile(client, member, rate_per_hour=50).status_code == 200
    body = own(client, member)
    assert (body["pin"], body["travel_radius_km"], body["business_address"], body["about_me"]) == (
        BARSHA,
        20,
        "Al Barsha 1",
        "Hello",
    )


def test_each_is_removed_by_sending_nothing(client: TestClient, world: World) -> None:
    member = add_member(world, "provider", mobile_number="+971500000303")
    put_profile(client, member, travel_radius_km=20, business_address="Al Barsha", about_me="Hi")
    put_profile(client, member, travel_radius_km=None, business_address="  ", about_me="")
    body = own(client, member)
    assert (body["travel_radius_km"], body["business_address"], body["about_me"]) == (
        None,
        None,
        None,
    )


@pytest.mark.parametrize(
    "extra",
    [
        {"travel_radius_km": 0},
        {"travel_radius_km": 501},
        {"travel_radius_km": 2.5},
        {"business_address": "x" * 301},
        {"about_me": "x" * 501},
    ],
)
def test_out_of_range_values_are_refused(
    client: TestClient, world: World, extra: dict[str, Any]
) -> None:
    member = add_member(world, "provider", mobile_number="+971500000304")
    assert put_profile(client, member, **extra).status_code == 422


def test_the_longest_values_are_accepted(client: TestClient, world: World) -> None:
    member = add_member(world, "provider", mobile_number="+971500000305")
    response = put_profile(
        client, member, travel_radius_km=500, business_address="x" * 300, about_me="y" * 500
    )
    assert response.status_code == 200, response.text


def test_a_searcher_sees_the_address_radius_and_about_me(client: TestClient, world: World) -> None:
    provider = add_member(world, "provider", mobile_number="+971500000306")
    put_profile(
        client,
        provider,
        travel_radius_km=15,
        business_address="Al Barsha 1",
        about_me="Eight years in Dubai.",
    )
    searcher = add_member(world, "searcher")
    seen = client.get(
        f"{API}/freelancers/{provider.person.id}", headers=headers_of(client, searcher)
    ).json()
    assert (seen["travel_radius_km"], seen["business_address"], seen["about_me"]) == (
        15,
        "Al Barsha 1",
        "Eight years in Dubai.",
    )


def test_closing_the_account_clears_the_address_and_about_me(
    client: TestClient, world: World
) -> None:
    member = add_member(world, "provider", mobile_number="+971500000307")
    put_profile(client, member, business_address="Al Barsha 1", about_me="Hello")
    close(client, member)
    world.session.refresh(member.person)
    assert member.person.business_address is None
    assert member.person.about_me is None


def test_a_mobile_number_must_start_with_plus(client: TestClient, world: World) -> None:
    member = add_member(world, "provider", mobile_number="+971500000308")
    response = put_profile(client, member, mobile_number="0501234567")
    assert response.status_code == 422
    assert "+ then 7 to 15 digits" in response.text


# ---- finding an address on the map ---------------------------------------------------------


def test_a_provider_finds_an_address(
    client: TestClient, world: World, monkeypatch: pytest.MonkeyPatch
) -> None:
    asked: list[str] = []

    def found(address: str) -> Pin:
        asked.append(address)
        return Pin(**BARSHA)

    monkeypatch.setattr(places, "find_place", found)
    member = add_member(world, "provider")
    response = client.get(
        f"{API}/places/find", params={"q": "Al Barsha 1, Dubai"}, headers=headers_of(client, member)
    )
    assert response.status_code == 200 and response.json() == BARSHA
    assert asked == ["Al Barsha 1, Dubai"]


def test_an_address_not_found_is_null(
    client: TestClient, world: World, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(places, "find_place", lambda _: None)
    member = add_member(world, "provider")
    response = client.get(
        f"{API}/places/find", params={"q": "Nowhere"}, headers=headers_of(client, member)
    )
    assert response.status_code == 200 and response.json() is None


@pytest.mark.parametrize("q", ["ab", "x" * 301])
def test_the_address_is_3_to_300_characters(client: TestClient, world: World, q: str) -> None:
    member = add_member(world, "provider")
    response = client.get(f"{API}/places/find", params={"q": q}, headers=headers_of(client, member))
    assert response.status_code == 422


def test_a_searcher_cannot_look_up_addresses(client: TestClient, world: World) -> None:
    searcher = add_member(world, "searcher")
    response = client.get(
        f"{API}/places/find", params={"q": "Al Barsha"}, headers=headers_of(client, searcher)
    )
    assert response.status_code == 403


# ---- the lookup itself, with the network replaced ------------------------------------------


class _Settings:
    def __init__(self, environment: str) -> None:
        self.environment = environment


class Network:
    """What the lookup sent, and what the service answers next."""

    def __init__(self) -> None:
        self.sent: list[dict[str, Any]] = []
        self.reply: list[dict[str, str]] = [{"lat": "25.109", "lon": "55.196"}]

    def get(self, url: str, **kwargs: Any) -> httpx.Response:
        self.sent.append({"url": url, **kwargs})
        return httpx.Response(200, json=self.reply, request=httpx.Request("GET", url))


@pytest.fixture
def online(monkeypatch: pytest.MonkeyPatch) -> Network:
    """Lets the lookup run as outside CI, with the network replaced."""
    network = Network()
    monkeypatch.setattr(geocoding, "get_settings", lambda: _Settings("production"))
    monkeypatch.setattr(geocoding, "_MIN_GAP_SECONDS", 0.0)
    monkeypatch.setattr(httpx, "get", network.get)
    return network


def test_the_lookup_asks_openstreetmap_politely(online: Network) -> None:
    assert geocoding.find_place("  Al  Barsha 1,\nDubai ") == Pin(lat=25.109, lng=55.196)
    (request,) = online.sent
    assert request["url"] == geocoding.NOMINATIM_URL
    assert request["params"] == {"q": "Al Barsha 1, Dubai", "format": "jsonv2", "limit": 1}
    assert request["headers"] == {"User-Agent": geocoding.USER_AGENT}


def test_the_lookup_finds_nothing_when_there_is_no_match(online: Network) -> None:
    online.reply = []
    assert geocoding.find_place("Nowhere") is None


def test_the_lookup_finds_nothing_when_the_service_fails(
    online: Network, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fail(url: str, **kwargs: Any) -> httpx.Response:
        raise httpx.ConnectError("down")

    monkeypatch.setattr(httpx, "get", fail)
    assert geocoding.find_place("Al Barsha") is None


def test_nothing_is_sent_in_ci(monkeypatch: pytest.MonkeyPatch) -> None:
    def never(*args: Any, **kwargs: Any) -> httpx.Response:
        raise AssertionError("the network was reached")

    monkeypatch.setattr(geocoding, "get_settings", lambda: _Settings("ci"))
    monkeypatch.setattr(httpx, "get", never)
    assert geocoding.find_place("Al Barsha 1, Dubai") is None
