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
        "can_edit": True,
        "capacity": None,
        "places_left": None,
    }
    seen = get(client, member, group)
    assert seen.status_code == 200
    assert seen.json() == {
        "location": "Al Rigga Road, Deira",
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
