"""How many a home group holds: who sets it, what is shown, and nobody added to a full group
(docs/verification.md, "Home group leaders", step 6)."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import HomeGroup, Person
from tests.api_helpers import API, MEETING
from tests.test_admission import headers_of, leader, owner_member
from tests.test_person_auth import Member, add_member
from tests.test_signup import details
from tests.trust_helpers import World

pytestmark = pytest.mark.db


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def set_capacity(client: TestClient, who: Member, group: HomeGroup, capacity: int) -> Any:
    return client.put(
        f"{API}/home-groups/{group.id}/capacity",
        headers=headers_of(client, who),
        json={"capacity": capacity},
    )


def people_in(session: Session, group: HomeGroup) -> int:
    return (
        session.scalar(
            select(func.count()).select_from(Person).where(Person.home_group_id == group.id)
        )
        or 0
    )


def places_in_list(client: TestClient, world: World, group: HomeGroup) -> int | None:
    items = client.get(f"{API}/churches/{world.church.id}/home-groups").json()["items"]
    return next(item["places_left"] for item in items if item["id"] == str(group.id))


def test_the_leader_sets_it_and_choosers_see_the_places_left(
    client: TestClient, world: World
) -> None:
    lead, group = leader(world)
    add_member(world, "searcher", group=group)
    assert places_in_list(client, world, group) is None  # no capacity: no limit
    response = set_capacity(client, lead, group, 5)
    assert response.status_code == 200, response.text
    assert response.json()["capacity"] == 5
    assert response.json()["places_left"] == 3  # the leader and the member
    assert places_in_list(client, world, group) == 3


def test_only_the_leader_sets_it(client: TestClient, world: World) -> None:
    lead, group = leader(world)
    member = add_member(world, "provider", group=group)
    assert set_capacity(client, member, group, 5).status_code == 403
    assert set_capacity(client, owner_member(world), group, 5).status_code == 403
    assert set_capacity(client, add_member(world, "searcher"), group, 5).status_code == 404
    assert set_capacity(client, lead, group, 0).status_code == 422
    assert set_capacity(client, lead, group, 1001).status_code == 422


def test_nobody_can_join_a_full_group_and_applicants_count(
    client: TestClient, world: World, session: Session
) -> None:
    lead, group = leader(world)
    assert set_capacity(client, lead, group, 2).status_code == 200
    first = client.post(f"{API}/auth/signup", json=details(home_group_id=str(group.id)))
    assert first.status_code == 201, first.text  # a pending applicant takes the last place
    assert places_in_list(client, world, group) == 0
    second = client.post(f"{API}/auth/signup", json=details(home_group_id=str(group.id)))
    assert second.status_code == 409
    assert second.json()["error"]["code"] == "group_full"
    assert people_in(session, group) == 2


def test_lowering_it_removes_nobody(client: TestClient, world: World, session: Session) -> None:
    lead, group = leader(world)
    for _ in range(3):
        add_member(world, "searcher", group=group)
    response = set_capacity(client, lead, group, 2)
    assert response.status_code == 200
    assert response.json()["places_left"] == 0
    assert people_in(session, group) == 4


def test_nobody_moves_into_a_full_group(client: TestClient, world: World) -> None:
    full_lead, full = leader(world)
    assert set_capacity(client, full_lead, full, 1).status_code == 200
    mover = add_member(world, "searcher")
    asked = client.post(
        f"{API}/move-requests",
        headers=headers_of(client, mover),
        json={"home_group_id": str(full.id)},
    )
    assert asked.status_code == 409 and asked.json()["error"]["code"] == "group_full"
    moved = client.post(
        f"{API}/verifier/people/{mover.person.id}/move",
        headers=headers_of(client, owner_member(world)),
        json={"home_group_id": str(full.id)},
    )
    assert moved.status_code == 409 and moved.json()["error"]["code"] == "group_full"


def test_a_requested_group_starts_with_its_capacity(client: TestClient, world: World) -> None:
    member = add_member(world, "searcher")
    asked = client.post(
        f"{API}/group-requests",
        headers=headers_of(client, member),
        json={
            "group_name": "Hilltop",
            "location": "https://maps.google.com/x",
            "meeting": MEETING,
            "area": "Al Barsha",
            "capacity": 8,
        },
    )
    assert asked.status_code == 201, asked.text
    assert asked.json()["request"]["capacity"] == 8
    approved = client.post(
        f"{API}/group-requests/{asked.json()['request']['id']}/approve",
        headers=headers_of(client, owner_member(world)),
        json={},
    )
    assert approved.status_code == 200, approved.text
    group = world.session.get(HomeGroup, member.person.home_group_id)
    world.session.refresh(group)
    assert group is not None and group.capacity == 8
    assert places_in_list(client, world, group) == 7


def test_asking_for_a_group_offers_10_and_allows_at_most_1000(
    client: TestClient, world: World
) -> None:
    member = add_member(world, "searcher")
    too_many = client.post(
        f"{API}/group-requests",
        headers=headers_of(client, member),
        json={
            "group_name": "Hilltop",
            "location": "https://maps.google.com/x",
            "meeting": MEETING,
            "area": "Al Barsha",
            "capacity": 1001,
        },
    )
    assert too_many.status_code == 422
    asked = client.post(
        f"{API}/group-requests",
        headers=headers_of(client, member),
        json={
            "group_name": "Hilltop",
            "location": "https://maps.google.com/x",
            "meeting": MEETING,
            "area": "Al Barsha",
        },
    )
    assert asked.status_code == 201, asked.text
    assert asked.json()["request"]["capacity"] == 10
