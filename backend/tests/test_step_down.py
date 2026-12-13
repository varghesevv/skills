"""A VERIFIER asks to step down; the ADMIN appoints a successor or declines (docs/verification.md,
"Succession", point 5). A leader steps down before asking for a new group."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import HomeGroup, Notification, Person
from tests.api_helpers import API, MEETING
from tests.test_admission import headers_of, leader, owner_member
from tests.test_person_auth import Member, add_member
from tests.trust_helpers import World, check_rules

pytestmark = pytest.mark.db

URL = f"{API}/step-down-requests"


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def ask(client: TestClient, who: Member, reason: str | None = None) -> Any:
    return client.post(URL, headers=headers_of(client, who), json={"reason": reason})


def appoint(
    client: TestClient, who: Member, request_id: str, successor: Person, **body: Any
) -> Any:
    return client.post(
        f"{URL}/{request_id}/appoint",
        headers=headers_of(client, who),
        json={"successor_id": str(successor.id), **body},
    )


def kinds(session: Session, who: Person) -> list[str]:
    return [
        n.kind
        for n in session.scalars(select(Notification).where(Notification.person_id == who.id))
    ]


def test_the_admin_appoints_a_member_of_the_group(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)  # the OWNER is the ADMIN of the first church
    lena, group = leader(world)
    priya = add_member(world, "provider", group=group)
    asked = ask(client, lena, "Moving to Abu Dhabi")
    assert asked.status_code == 201, asked.text
    assert asked.json()["reason"] == "Moving to Abu Dhabi"
    assert asked.json()["group"]["name"] == group.name
    assert "step_down_requested" in kinds(session, admin.person)
    mine = client.get(f"{URL}/mine", headers=headers_of(client, lena)).json()["request"]
    assert mine["id"] == asked.json()["id"]
    assert ask(client, lena).json()["error"]["code"] == "step_down_open"
    listed = client.get(URL, headers=headers_of(client, admin)).json()["items"]
    assert [r["id"] for r in listed] == [asked.json()["id"]]

    done = appoint(client, admin, asked.json()["id"], priya.person, former_leader_status="searcher")
    assert done.status_code == 204, done.text
    for person in (lena.person, priya.person):
        session.refresh(person)
    session.refresh(group)
    assert group.leader_id == priya.person.id
    assert (lena.person.status, priya.person.status) == ("searcher", "verifier")
    assert lena.person.home_group_id == group.id  # they stay in the group
    assert "leader_stepped_down" in kinds(session, lena.person)
    assert "leader_appointed" in kinds(session, priya.person)
    assert client.get(URL, headers=headers_of(client, admin)).json()["items"] == []
    check_rules(session)


def test_a_member_of_another_group_moves_in_to_lead(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)
    lena, group = leader(world)
    add_member(world, "searcher", group=group)
    sam = add_member(world, "provider", group=world.group)  # in the OWNER's group
    request_id = ask(client, lena).json()["id"]
    done = appoint(client, admin, request_id, sam.person)
    assert done.status_code == 204, done.text
    session.refresh(sam.person)
    session.refresh(group)
    assert (sam.person.home_group_id, group.leader_id) == (group.id, sam.person.id)
    assert sam.person.status == "verifier"
    check_rules(session)


def test_a_leader_of_another_group_cannot_be_moved_in(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)
    lena, _ = leader(world)
    hari, _ = leader(world)
    request_id = ask(client, lena).json()["id"]
    refused = appoint(client, admin, request_id, hari.person)
    assert refused.json()["error"]["code"] == "successor_not_member"


def test_the_successor_cannot_move_into_a_full_group(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)
    lena, group = leader(world)
    group.capacity = 1
    sam = add_member(world, "provider", group=world.group)
    session.flush()
    request_id = ask(client, lena).json()["id"]
    assert appoint(client, admin, request_id, sam.person).json()["error"]["code"] == "group_full"


def test_declined_the_leader_keeps_leading_and_can_withdraw_another(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)
    lena, group = leader(world)
    first = ask(client, lena).json()["id"]
    declined = client.post(f"{URL}/{first}/decline", headers=headers_of(client, admin))
    assert declined.status_code == 204
    assert "step_down_declined" in kinds(session, lena.person)
    session.refresh(group)
    assert group.leader_id == lena.person.id
    second = ask(client, lena).json()["id"]
    withdrawn = client.post(f"{URL}/{second}/withdraw", headers=headers_of(client, lena))
    assert withdrawn.status_code == 204
    assert "step_down_withdrawn" in kinds(session, admin.person)
    assert client.get(f"{URL}/mine", headers=headers_of(client, lena)).json()["request"] is None


def test_only_a_verifier_who_leads_asks(client: TestClient, world: World) -> None:
    owner = owner_member(world)  # an ADMIN or the OWNER hand on their own group instead
    assert ask(client, owner).status_code == 403
    searcher = add_member(world, "searcher")
    assert ask(client, searcher).status_code == 403


def test_a_leader_asks_to_step_down_before_asking_for_a_new_group(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)
    lena, group = leader(world)
    priya = add_member(world, "provider", group=group)
    body = {
        "group_name": "Jumeirah",
        "location": "https://maps.google.com/x",
        "meeting": MEETING,
        "area": "Al Barsha",
    }
    refused = client.post(f"{API}/group-requests", headers=headers_of(client, lena), json=body)
    assert refused.json()["error"]["code"] == "leads_a_group"
    request_id = ask(client, lena).json()["id"]
    assert appoint(client, admin, request_id, priya.person).status_code == 204
    asked = client.post(f"{API}/group-requests", headers=headers_of(client, lena), json=body)
    assert asked.status_code == 201, asked.text
    approved = client.post(
        f"{API}/group-requests/{asked.json()['request']['id']}/approve",
        headers=headers_of(client, admin),
    )
    assert approved.status_code == 200, approved.text
    session.refresh(lena.person)
    new = session.get(HomeGroup, lena.person.home_group_id)
    assert new is not None and new.name == "Jumeirah" and new.leader_id == lena.person.id
    check_rules(session)


def test_a_request_is_stale_once_someone_else_leads_the_group(
    client: TestClient, session: Session, world: World
) -> None:
    admin = owner_member(world)
    lena, group = leader(world)
    priya = add_member(world, "provider", group=group)
    request_id = ask(client, lena).json()["id"]
    replaced = client.put(
        f"{API}/home-groups/{group.id}/leader",
        headers=headers_of(client, admin),
        json={"successor_id": str(priya.person.id), "former_leader_status": "provider"},
    )
    assert replaced.status_code == 200, replaced.text
    assert client.get(URL, headers=headers_of(client, admin)).json()["items"] == []
    assert appoint(client, admin, request_id, priya.person).json()["error"]["code"] == (
        "request_stale"
    )
