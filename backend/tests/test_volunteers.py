"""Volunteer leaders and volunteer homes, paired by the church's ADMIN (decision D-57)."""

import secrets
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import HomeGroup, Notification, Person
from app.models.volunteers import HomeOffer, LeaderOffer
from tests.api_helpers import API
from tests.test_admission import headers_of, owner_member
from tests.test_person_auth import Member, add_member
from tests.trust_helpers import World, check_rules

pytestmark = pytest.mark.db

MAP = "https://www.google.com/maps/place/Marina/@25.08,55.14,15z"
THURSDAY = {"day": "thursday", "starts": "19:30", "ends": "21:30"}
FREE = [
    {"day": "tuesday", "starts": "18:00", "ends": "22:00"},
    {"day": "thursday", "starts": "19:00", "ends": "22:00"},
]


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def offer_to_lead(client: TestClient, who: Member, free: list[dict[str, str]] = FREE) -> Any:
    return client.put(
        f"{API}/me/leader-offer",
        headers=headers_of(client, who),
        json={"availability": free, "area": "Al Barsha", "travel_km": 10},
    )


def offer_home(client: TestClient, who: Member, slot: dict[str, str] = THURSDAY) -> Any:
    return client.post(
        f"{API}/me/home-offers",
        headers=headers_of(client, who),
        json={"location": MAP, "area": "Dubai Marina", "slot": slot, "capacity": 12},
    )


def pair(client: TestClient, who: Member, leader: str, home: str, name: str = "Marina") -> Any:
    return client.post(
        f"{API}/volunteers/pair",
        headers=headers_of(client, who),
        json={"leader_offer_id": leader, "home_offer_id": home, "group_name": name},
    )


def kinds(session: Session, person: Person) -> list[str]:
    rows = session.scalars(select(Notification).where(Notification.person_id == person.id))
    return sorted(n.kind for n in rows)


def test_a_member_offers_to_lead_changes_it_and_withdraws(
    client: TestClient, session: Session, world: World
) -> None:
    sam = add_member(world, "searcher")
    made = offer_to_lead(client, sam)
    assert made.status_code == 200, made.text
    assert made.json()["area"] == "Al Barsha" and len(made.json()["availability"]) == 2
    assert "leader_volunteered" in kinds(session, world.owner)  # the ADMIN of their church
    changed = offer_to_lead(client, sam, FREE[:1])
    assert changed.json()["id"] == made.json()["id"]
    mine = client.get(f"{API}/me/volunteering", headers=headers_of(client, sam)).json()
    assert mine["leader_offer"]["availability"] == [
        {"day": "tuesday", "starts": "18:00:00", "ends": "22:00:00"}
    ]
    gone = client.delete(f"{API}/me/leader-offer", headers=headers_of(client, sam))
    assert gone.status_code == 204
    mine = client.get(f"{API}/me/volunteering", headers=headers_of(client, sam)).json()
    assert mine["leader_offer"] is None


@pytest.mark.parametrize("status", ["pending", "verifier"])
def test_only_an_admitted_member_who_leads_nothing_offers_to_lead(
    client: TestClient, world: World, status: str
) -> None:
    refused = offer_to_lead(client, add_member(world, status))
    assert refused.status_code == 403


def test_a_member_offers_their_home_and_is_a_pending_host_until_it_is_withdrawn(
    client: TestClient, session: Session, world: World
) -> None:
    mia = add_member(world, "provider")
    made = offer_home(client, mia)
    assert made.status_code == 201, made.text
    session.refresh(mia.person)
    assert mia.person.status == "provider" and mia.person.host_status == "pending_host"
    assert "home_volunteered" in kinds(session, world.owner)
    me = client.get(f"{API}/me", headers=headers_of(client, mia)).json()
    assert me["host_status"] == "pending_host"
    home_id = made.json()["id"]
    moved = client.put(
        f"{API}/me/home-offers/{home_id}",
        headers=headers_of(client, mia),
        json={"location": MAP, "area": "JBR", "slot": THURSDAY, "capacity": 8},
    )
    assert moved.status_code == 200 and moved.json()["area"] == "JBR"
    gone = client.delete(f"{API}/me/home-offers/{home_id}", headers=headers_of(client, mia))
    assert gone.status_code == 204
    session.refresh(mia.person)
    assert mia.person.host_status == "none"


def test_a_leader_does_not_offer_their_home(client: TestClient, world: World) -> None:
    assert offer_home(client, add_member(world, "verifier")).status_code == 403


def test_an_applicant_offers_their_home_when_joining_and_it_waits_until_they_are_admitted(
    client: TestClient, session: Session, world: World
) -> None:
    password = secrets.token_urlsafe(16)
    joined = client.post(
        f"{API}/auth/signup",
        json={
            "full_name": "Hana Host",
            "email": f"hana-{secrets.token_hex(4)}@example.com",
            "mobile_number": f"+9715{secrets.randbelow(10**8):08d}",
            "password": password,
            "requested_status": "searcher",
            "home_group_id": str(world.group.id),
            "home_offer": {"location": MAP, "area": "Dubai Marina", "slot": THURSDAY},
        },
    )
    assert joined.status_code == 201, joined.text
    hana = session.get(Person, joined.json()["id"])
    assert hana is not None and hana.host_status == "pending_host"
    owner = owner_member(world)
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    [home] = board["homes"]
    assert home["home"]["host_admitted"] is False and home["home"]["capacity"] == 10
    lead = add_member(world, "searcher")
    leader_offer = offer_to_lead(client, lead).json()["id"]
    refused = pair(client, owner, leader_offer, home["home"]["id"])
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "host_not_admitted"


def test_the_admin_pairs_a_leader_and_a_home_into_a_new_group(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)  # the ADMIN of their own church
    sam = add_member(world, "searcher")
    mia = add_member(world, "provider")
    leader_offer = offer_to_lead(client, sam).json()["id"]
    home_id = offer_home(client, mia).json()["id"]
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert [lo["id"] for lo in board["leaders"]] == [leader_offer]
    assert board["homes"][0]["leader_offer_ids"] == [leader_offer]
    done = pair(client, owner, leader_offer, home_id)
    assert done.status_code == 201, done.text
    group = session.get(HomeGroup, done.json()["group"]["id"])
    assert group is not None
    for person in (sam.person, mia.person):
        session.refresh(person)
    assert (group.name, group.location, group.area, group.capacity) == (
        "Marina",
        MAP,
        "Dubai Marina",
        12,
    )
    assert group.meeting_day == "thursday" and group.leader_id == sam.person.id
    assert group.host_id == mia.person.id
    assert sam.person.status == "verifier" and sam.person.home_group_id == group.id
    assert mia.person.status == "provider" and mia.person.home_group_id == group.id
    assert mia.person.host_status == "host"
    assert "leader_appointed" in kinds(session, sam.person)
    assert "home_paired" in kinds(session, mia.person)
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert board == {"leaders": [], "homes": []}
    mine = client.get(f"{API}/me/volunteering", headers=headers_of(client, mia)).json()
    assert mine["host_status"] == "host" and mine["home_offers"][0]["group"]["name"] == "Marina"
    check_rules(session)


def test_a_leader_is_offered_only_for_homes_at_a_time_they_are_free(
    client: TestClient, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "searcher")
    mia = add_member(world, "provider")
    leader_offer = offer_to_lead(client, sam).json()["id"]
    sunday = {"day": "sunday", "starts": "10:00", "ends": "12:00"}
    home_id = offer_home(client, mia, sunday).json()["id"]
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert board["homes"][0]["leader_offer_ids"] == []
    refused = pair(client, owner, leader_offer, home_id)
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "not_free"


def test_each_church_pairs_its_own_volunteers(
    client: TestClient, session: Session, world: World
) -> None:
    church, group, admin = world.add_church("Hope Church")
    hope_admin = Member(admin, secrets.token_urlsafe(16))
    admin.password_hash = hash_password(hope_admin.password)
    session.flush()
    sam = add_member(world, "searcher", church_id=church.id, home_group_id=group.id)
    mia = add_member(world, "provider", church_id=church.id, home_group_id=group.id)
    leader_offer = offer_to_lead(client, sam).json()["id"]
    home_id = offer_home(client, mia).json()["id"]
    owner = owner_member(world)
    assert client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json() == {
        "leaders": [],
        "homes": [],
    }
    assert pair(client, owner, leader_offer, home_id).status_code == 404
    assert pair(client, hope_admin, leader_offer, home_id).status_code == 201
    check_rules(session)


def test_a_host_who_stops_hosting_leaves_the_group_its_details_and_the_admin_is_told(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "searcher")
    mia = add_member(world, "provider")
    home_id = offer_home(client, mia).json()["id"]
    pair(client, owner, offer_to_lead(client, sam).json()["id"], home_id)
    stopped = client.delete(f"{API}/me/home-offers/{home_id}", headers=headers_of(client, mia))
    assert stopped.status_code == 204
    session.expire_all()
    group = session.scalar(select(HomeGroup).where(HomeGroup.name == "Marina"))
    assert group is not None and group.host_id is None and group.location == MAP
    assert mia.person.host_status == "none" and mia.person.home_group_id == group.id
    assert "host_stopped" in kinds(session, world.owner)
    check_rules(session)


def test_a_revoked_host_stops_hosting_and_their_offers_end(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "searcher")
    mia = add_member(world, "provider")
    home_id = offer_home(client, mia).json()["id"]
    pair(client, owner, offer_to_lead(client, sam).json()["id"], home_id)
    spare = offer_home(client, mia, {"day": "monday", "starts": "19:00", "ends": "21:00"})
    assert spare.status_code == 201
    revoked = client.put(
        f"{API}/verifier/people/{mia.person.id}/status",
        headers=headers_of(client, owner),
        json={"to": "revoked"},
    )
    assert revoked.status_code == 200, revoked.text
    session.expire_all()
    group = session.scalar(select(HomeGroup).where(HomeGroup.name == "Marina"))
    assert group is not None and group.host_id is None
    assert mia.person.host_status == "none"
    open_homes = session.scalars(
        select(HomeOffer).where(
            HomeOffer.host_id == mia.person.id, HomeOffer.withdrawn_at.is_(None)
        )
    ).all()
    assert open_homes == []
    check_rules(session)


def test_a_member_appointed_to_lead_another_way_no_longer_offers_to_lead(
    client: TestClient, session: Session, world: World
) -> None:
    sam = add_member(world, "searcher")
    offer_to_lead(client, sam)
    sam.person.status = "verifier"  # as a succession would make them
    world.add_group(sam.person, "Sam's group")
    session.flush()
    offer = session.scalar(select(LeaderOffer).where(LeaderOffer.person_id == sam.person.id))
    assert offer is not None and offer.closed_at is not None
