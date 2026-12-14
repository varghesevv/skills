"""Where a home group meets: who sees it and who changes it (verification.md)."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import HomeGroup
from tests.api_helpers import API
from tests.test_admission import headers_of, leader, owner_member
from tests.test_person_auth import Member, add_member
from tests.test_succession import second_church_admin
from tests.trust_helpers import World

pytestmark = pytest.mark.db


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def get(client: TestClient, who: Member, group: HomeGroup) -> Any:
    return client.get(f"{API}/home-groups/{group.id}/location", headers=headers_of(client, who))


def put(client: TestClient, who: Member, group: HomeGroup, location: str | None) -> Any:
    return client.put(
        f"{API}/home-groups/{group.id}/location",
        headers=headers_of(client, who),
        json={"location": location},
    )


def test_the_leader_sets_it_and_a_member_sees_it(client: TestClient, world: World) -> None:
    lead, group = leader(world)
    member = add_member(world, "searcher", group=group)
    response = put(client, lead, group, "  Al Rigga Road, Deira  ")
    assert response.status_code == 200, response.text
    assert response.json() == {
        "location": "Al Rigga Road, Deira",
        "pin": None,
        "community": None,
        "area": None,
        "meeting": None,
        "can_edit": True,
        "capacity": None,
        "places_left": None,
    }
    seen = get(client, member, group)
    assert seen.status_code == 200
    assert seen.json() == {
        "location": "Al Rigga Road, Deira",
        "pin": None,
        "community": None,
        "area": None,
        "meeting": None,
        "can_edit": False,
        "capacity": None,
        "places_left": None,
    }


def test_a_member_cannot_change_it(client: TestClient, world: World) -> None:
    _, group = leader(world)
    member = add_member(world, "provider", group=group)
    response = put(client, member, group, "Somewhere")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "status_not_allowed"


def test_only_the_leader_changes_it_and_an_empty_one_clears_it(
    client: TestClient, world: World
) -> None:
    lead, group = leader(world)
    owner = owner_member(world)
    put(client, lead, group, "Deira")
    refused = put(client, owner, group, "Elsewhere")
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "status_not_allowed"
    assert get(client, owner, group).json() == {
        "location": "Deira",
        "pin": None,
        "community": None,
        "area": None,
        "meeting": None,
        "can_edit": False,
        "capacity": None,
        "places_left": None,
    }
    cleared = put(client, lead, group, "   ")
    assert cleared.status_code == 200
    assert cleared.json()["location"] is None


def test_an_admin_changes_the_location_of_the_group_they_lead(
    client: TestClient, world: World
) -> None:
    admin, own_group = second_church_admin(world)
    assert put(client, admin, own_group, "Hope Hall").json() == {
        "location": "Hope Hall",
        "pin": None,
        "community": None,
        "area": None,
        "meeting": None,
        "can_edit": True,
        "capacity": None,
        "places_left": None,
    }


def test_nobody_else_sees_it(client: TestClient, world: World) -> None:
    lead, group = leader(world)
    put(client, lead, group, "A house")
    applicant = add_member(world, "pending", group=group)
    other_lead, _ = leader(world)
    other_admin, _ = second_church_admin(world)
    for who in (other_lead, other_admin):
        assert get(client, who, group).status_code == 404
        assert put(client, who, group, "Elsewhere").status_code == 404
    assert get(client, applicant, group).status_code == 403  # not admitted yet


def test_it_is_at_most_500_characters(client: TestClient, world: World) -> None:
    lead, group = leader(world)
    assert put(client, lead, group, "x" * 501).status_code == 422


def put_area(client: TestClient, who: Member, group: HomeGroup, area: str | None) -> Any:
    return client.put(
        f"{API}/home-groups/{group.id}/area",
        headers=headers_of(client, who),
        json={"area": area},
    )


def test_the_area_is_set_by_the_leader_and_seen_by_anyone_choosing_a_group(
    client: TestClient, world: World
) -> None:
    lead, group = leader(world)
    put(client, lead, group, "Villa 12, Street 4, Al Barsha 1")
    response = put_area(client, lead, group, "  Al Barsha, Thursday evenings  ")
    assert response.status_code == 200, response.text
    assert response.json()["area"] == "Al Barsha, Thursday evenings"
    # Public: the list for choosing a group shows the area, never the location.
    listed = client.get(f"{API}/churches/{world.church.id}/home-groups").json()["items"]
    mine = next(item for item in listed if item["id"] == str(group.id))
    assert mine["area"] == "Al Barsha, Thursday evenings"
    assert "location" not in mine
    assert "Villa 12" not in str(listed)


def test_only_the_leader_changes_the_area_and_it_cannot_be_cleared(
    client: TestClient, world: World
) -> None:
    lead, group = leader(world)
    member = add_member(world, "provider", group=group)
    put_area(client, lead, group, "Deira")
    refused = put_area(client, member, group, "Elsewhere")
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "status_not_allowed"
    too_long = put_area(client, lead, group, "x" * 121)
    assert too_long.status_code == 422
    assert put_area(client, lead, group, "  ").status_code == 422
    assert put_area(client, lead, group, None).status_code == 422


def put_meeting(client: TestClient, who: Member, group: HomeGroup, meeting: dict[str, str]) -> Any:
    return client.put(
        f"{API}/home-groups/{group.id}/meeting", headers=headers_of(client, who), json=meeting
    )


def test_the_leader_sets_when_the_group_meets_and_choosers_see_it(
    client: TestClient, world: World
) -> None:
    lead, group = leader(world)
    member = add_member(world, "provider", group=group)
    meeting = {"day": "thursday", "starts": "19:30", "ends": "21:30"}
    refused = put_meeting(client, member, group, meeting)
    assert refused.status_code == 403
    for wrong in (
        {**meeting, "ends": "19:00"},  # finishes before it starts
        {**meeting, "ends": "19:30"},  # finishes as it starts
        {**meeting, "day": "someday"},
        {"day": "thursday", "starts": "19:30"},
    ):
        assert put_meeting(client, lead, group, wrong).status_code == 422
    response = put_meeting(client, lead, group, meeting)
    assert response.status_code == 200, response.text
    assert response.json()["meeting"] == {
        "day": "thursday",
        "starts": "19:30:00",
        "ends": "21:30:00",
    }
    listed = client.get(f"{API}/churches/{world.church.id}/home-groups").json()["items"]
    mine = next(item for item in listed if item["id"] == str(group.id))
    assert mine["meeting"] == response.json()["meeting"]
