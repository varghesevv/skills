"""Pins and maps (decision D-59): pins on offers and groups, who sees them, distances when
pairing, and the community a pin falls in."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import HomeGroup
from app.schemas.pin import Pin, km_between
from app.services import communities
from tests.api_helpers import API
from tests.test_admission import headers_of, owner_member
from tests.test_person_auth import Member, add_member
from tests.test_volunteers import FREE, HOME_WHEN, MAP, pair
from tests.trust_helpers import World, check_rules

pytestmark = pytest.mark.db

MARINA = {"lat": 25.0805, "lng": 55.1403}  # a home in Dubai Marina
JLT = {"lat": 25.0693, "lng": 55.1413}  # a leader across the road, about 1.2 km away
MIRDIF = {"lat": 25.2200, "lng": 55.4200}  # a leader across town, about 32 km away


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def lead(client: TestClient, who: Member, pin: dict[str, float] | None) -> Any:
    body: dict[str, Any] = {"availability": FREE, "area": "Somewhere", "travel_km": 10}
    if pin is not None:
        body["pin"] = pin
    return client.put(f"{API}/me/leader-offer", headers=headers_of(client, who), json=body)


def home(client: TestClient, who: Member, pin: dict[str, float] | None) -> Any:
    body: dict[str, Any] = {"location": MAP, "area": "Dubai Marina", **HOME_WHEN, "capacity": 12}
    if pin is not None:
        body["pin"] = pin
    return client.post(f"{API}/me/home-offers", headers=headers_of(client, who), json=body)


def test_distances_on_the_earth() -> None:
    assert km_between(Pin(**MARINA), Pin(**JLT)) == 1.2
    assert 30 < km_between(Pin(**MARINA), Pin(**MIRDIF)) < 35
    assert km_between(Pin(**MARINA), Pin(**MARINA)) == 0


def test_offers_keep_their_pins_and_pairing_lists_the_nearest_leader_first(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    far, near, unknown = (add_member(world, "provider") for _ in range(3))
    far_id = lead(client, far, MIRDIF).json()["id"]
    near_id = lead(client, near, JLT).json()["id"]
    unknown_id = lead(client, unknown, None).json()["id"]
    mia = add_member(world, "provider")
    made = home(client, mia, MARINA)
    assert made.status_code == 201, made.text
    assert made.json()["pin"] == MARINA
    mine = client.get(f"{API}/me/volunteering", headers=headers_of(client, near)).json()
    assert mine["leader_offer"]["pin"] == JLT  # their own pin
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    matches = board["homes"][0]["leaders"]
    assert [m["leader_offer_id"] for m in matches] == [near_id, far_id, unknown_id]
    assert [m["km"] for m in matches][0] == 1.2 and matches[2]["km"] is None
    assert board["homes"][0]["home"]["pin"] == MARINA
    assert {lo["id"]: lo["pin"] for lo in board["leaders"]}[far_id] == MIRDIF
    # Pairing moves the home's pin to the group, which the ADMIN then sees on the map.
    done = pair(client, owner, near_id, made.json()["id"])
    assert done.status_code == 201, done.text
    group = session.get(HomeGroup, done.json()["group"]["id"])
    assert group is not None and (group.pin_lat, group.pin_lng) == (MARINA["lat"], MARINA["lng"])
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert board["groups"] == [
        {"id": str(group.id), "name": "Marina", "area": "Dubai Marina", "pin": MARINA}
    ]
    check_rules(session)


def test_a_pin_is_checked(client: TestClient, world: World) -> None:
    mia = add_member(world, "provider")
    assert home(client, mia, {"lat": 91, "lng": 55}).status_code == 422
    assert home(client, mia, {"lat": 25, "lng": 181}).status_code == 422


def test_only_the_leader_sets_the_groups_pin_and_only_those_who_see_its_location_see_it(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "provider")
    mia = add_member(world, "provider")
    leader_offer = lead(client, sam, None).json()["id"]
    home_id = home(client, mia, None).json()["id"]
    group_id = pair(client, owner, leader_offer, home_id).json()["group"]["id"]
    url = f"{API}/home-groups/{group_id}"
    moved = client.put(f"{url}/pin", headers=headers_of(client, sam), json={"pin": MARINA})
    assert moved.status_code == 200, moved.text
    assert moved.json()["pin"] == MARINA
    # The host is a member of the group: they see it, but only its leader moves it.
    seen = client.get(f"{url}/location", headers=headers_of(client, mia)).json()
    assert seen["pin"] == MARINA
    refused = client.put(f"{url}/pin", headers=headers_of(client, mia), json={"pin": JLT})
    assert refused.status_code == 403
    stranger = add_member(world, "searcher")
    hidden = client.get(f"{url}/location", headers=headers_of(client, stranger))
    assert hidden.status_code == 404
    cleared = client.put(f"{url}/pin", headers=headers_of(client, sam), json={"pin": None})
    assert cleared.json()["pin"] is None and cleared.json()["community"] is None
    check_rules(session)


SQUARE: dict[str, Any] = {
    "type": "FeatureCollection",
    "features": [
        {  # a big outline, and a small one inside it, which names the pins inside it
            "type": "Feature",
            "properties": {"name": "Big Town"},
            "geometry": {
                "type": "Polygon",
                "coordinates": [[[55, 25], [56, 25], [56, 26], [55, 26], [55, 25]]],
            },
        },
        {
            "type": "Feature",
            "properties": {"name": "Little Quarter"},
            "geometry": {
                "type": "MultiPolygon",
                "coordinates": [
                    [
                        [[55.1, 25.1], [55.2, 25.1], [55.2, 25.2], [55.1, 25.2], [55.1, 25.1]],
                        # a hole: a park inside it that belongs to the big town
                        [
                            [55.14, 25.14],
                            [55.16, 25.14],
                            [55.16, 25.16],
                            [55.14, 25.16],
                            [55.14, 25.14],
                        ],
                    ]
                ],
            },
        },
    ],
}


def test_the_smallest_outline_names_a_pin_and_holes_are_left_out() -> None:
    known = tuple(communities.parse(SQUARE))
    assert communities.community_at(Pin(lat=25.12, lng=55.12), known) == "Little Quarter"
    assert communities.community_at(Pin(lat=25.15, lng=55.15), known) == "Big Town"
    assert communities.community_at(Pin(lat=25.5, lng=55.5), known) == "Big Town"
    assert communities.community_at(Pin(lat=24.5, lng=55.5), known) is None
    assert communities.community_at(None, known) is None


def test_the_kept_outlines_name_real_places(client: TestClient) -> None:
    named = client.get(f"{API}/communities/at", params={"lat": 25.2200, "lng": 55.4200})
    assert named.status_code == 200 and named.json() == {"community": "Mirdif"}
    sea = client.get(f"{API}/communities/at", params={"lat": 25.5, "lng": 54.9})
    assert sea.json() == {"community": None}
    bad = client.get(f"{API}/communities/at", params={"lat": 95, "lng": 55})
    assert bad.status_code == 422
    shapes = client.get(
        f"{API}/communities/outlines", params=[("name", "Mirdif"), ("name", "Nowhere")]
    ).json()
    assert [c["name"] for c in shapes["items"]] == ["Mirdif"]
    assert shapes["attribution"] == "© OpenStreetMap contributors"


def test_people_choosing_a_group_see_its_community_never_its_pin(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "provider")
    mia = add_member(world, "provider")
    leader_offer = lead(client, sam, None).json()["id"]
    home_id = home(client, mia, {"lat": 25.2200, "lng": 55.4200}).json()["id"]
    pair(client, owner, leader_offer, home_id)
    church = world.owner.church_id
    listed = client.get(f"{API}/churches/{church}/home-groups").json()["items"]
    marina = next(g for g in listed if g["name"] == "Marina")
    assert marina["community"] == "Mirdif"
    assert "pin" not in marina and "location" not in marina
