"""Volunteer leaders and volunteer homes, paired by the church's ADMIN (decisions D-57, D-58)."""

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
# Free Tuesdays and Thursdays, 18:00 to 22:00: a leader chooses the meeting inside that.
HOME_WHEN: dict[str, Any] = {
    "days": ["thursday", "tuesday"],
    "window": {"starts": "18:00", "ends": "22:00"},
}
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


def offer_home(client: TestClient, who: Member, when: dict[str, Any] = HOME_WHEN) -> Any:
    return client.post(
        f"{API}/me/home-offers",
        headers=headers_of(client, who),
        json={"location": MAP, "area": "Dubai Marina", **when, "capacity": 12},
    )


def when(day: str, starts: str, ends: str) -> dict[str, Any]:
    return {"days": [day], "window": {"starts": starts, "ends": ends}}


def pair(
    client: TestClient,
    who: Member,
    leader: str,
    home: str,
    name: str = "Marina",
    day: str = "thursday",
) -> Any:
    return client.post(
        f"{API}/volunteers/pair",
        headers=headers_of(client, who),
        json={"leader_offer_id": leader, "home_offer_id": home, "day": day, "group_name": name},
    )


def kinds(session: Session, person: Person) -> list[str]:
    rows = session.scalars(select(Notification).where(Notification.person_id == person.id))
    return sorted(n.kind for n in rows)


def test_a_member_offers_to_lead_changes_it_and_withdraws(
    client: TestClient, session: Session, world: World
) -> None:
    sam = add_member(world, "provider")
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


@pytest.mark.parametrize("status", ["pending", "searcher", "verifier"])
def test_only_a_provider_who_leads_nothing_offers_to_lead(
    client: TestClient, world: World, status: str
) -> None:
    # A searcher need not have a testimony, so they do not lead (D-66).
    refused = offer_to_lead(client, add_member(world, status))
    assert refused.status_code == 403


def test_a_christian_searcher_offers_to_lead(client: TestClient, world: World) -> None:
    """A searcher whose leader confirmed the provider conditions leads like a provider (D-67)."""
    christian = add_member(world, "searcher", testimony_confirmed=True)
    assert offer_to_lead(client, christian).status_code in (200, 201)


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
        json={"location": MAP, "area": "JBR", **HOME_WHEN, "capacity": 8},
    )
    assert moved.status_code == 200 and moved.json()["area"] == "JBR"
    assert moved.json()["days"] == ["tuesday", "thursday"]  # in the order of the week
    assert moved.json()["window"] == {"starts": "18:00:00", "ends": "22:00:00"}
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
            "home_offer": {"location": MAP, "area": "Dubai Marina", **HOME_WHEN},
        },
    )
    assert joined.status_code == 201, joined.text
    hana = session.get(Person, joined.json()["id"])
    assert hana is not None and hana.host_status == "pending_host"
    owner = owner_member(world)
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    [home] = board["homes"]
    assert home["home"]["host_admitted"] is False and home["home"]["capacity"] == 10
    lead = add_member(world, "provider")
    leader_offer = offer_to_lead(client, lead).json()["id"]
    refused = pair(client, owner, leader_offer, home["home"]["id"])
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "host_not_admitted"


def test_the_admin_pairs_a_leader_and_a_home_into_a_new_group(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)  # the ADMIN of their own church
    sam = add_member(world, "provider")
    mia = add_member(world, "provider")
    leader_offer = offer_to_lead(client, sam).json()["id"]
    home_id = offer_home(client, mia).json()["id"]
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert [lo["id"] for lo in board["leaders"]] == [leader_offer]
    # Sam is free Tuesdays 18:00 to 22:00 and Thursdays 19:00 to 22:00, inside the home's window.
    assert board["homes"][0]["leaders"] == [
        {
            "leader_offer_id": leader_offer,
            "meetings": [
                {"day": "tuesday", "starts": "18:00:00", "ends": "22:00:00"},
                {"day": "thursday", "starts": "19:00:00", "ends": "22:00:00"},
            ],
            "km": None,  # neither dropped a pin
        }
    ]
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
    # It starts meeting for the whole overlap on the day the ADMIN chose.
    assert (group.meeting_day, str(group.meeting_starts), str(group.meeting_ends)) == (
        "thursday",
        "19:00:00",
        "22:00:00",
    )
    assert group.leader_id == sam.person.id
    assert group.host_id == mia.person.id
    assert sam.person.status == "verifier" and sam.person.home_group_id == group.id
    assert mia.person.status == "provider" and mia.person.home_group_id == group.id
    assert mia.person.host_status == "host"
    assert "leader_appointed" in kinds(session, sam.person)
    assert "home_paired" in kinds(session, mia.person)
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert board == {"leaders": [], "homes": [], "groups": []}
    mine = client.get(f"{API}/me/volunteering", headers=headers_of(client, mia)).json()
    assert mine["host_status"] == "host" and mine["home_offers"][0]["group"]["name"] == "Marina"
    check_rules(session)


def test_a_leader_is_offered_only_for_homes_on_a_day_they_are_free_while_it_is(
    client: TestClient, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "provider")
    mia = add_member(world, "provider")
    leader_offer = offer_to_lead(client, sam).json()["id"]
    home_id = offer_home(client, mia, when("sunday", "10:00", "12:00")).json()["id"]
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert board["homes"][0]["leaders"] == []
    refused = pair(client, owner, leader_offer, home_id, day="sunday")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "not_free"


def test_a_window_that_only_touches_the_leaders_time_is_no_match(
    client: TestClient, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "provider")
    leader_offer = offer_to_lead(client, sam).json()["id"]  # Thursdays from 19:00
    mia = add_member(world, "provider")
    home_id = offer_home(client, mia, when("thursday", "17:00", "19:00")).json()["id"]
    board = client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json()
    assert board["homes"][0]["leaders"] == []
    assert pair(client, owner, leader_offer, home_id).status_code == 409


def test_the_leader_narrows_the_meeting_inside_the_homes_days_and_window(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "provider")
    mia = add_member(world, "provider")
    home_id = offer_home(client, mia).json()["id"]
    group_id = pair(client, owner, offer_to_lead(client, sam).json()["id"], home_id).json()[
        "group"
    ]["id"]

    def set_meeting(day: str, starts: str, ends: str) -> Any:
        return client.put(
            f"{API}/home-groups/{group_id}/meeting",
            headers=headers_of(client, sam),
            json={"day": day, "starts": starts, "ends": ends},
        )

    assert set_meeting("thursday", "19:30", "21:30").status_code == 200
    assert set_meeting("tuesday", "18:00", "20:00").status_code == 200  # another of its days
    for outside in (("monday", "19:30", "21:30"), ("thursday", "17:30", "19:30")):
        refused = set_meeting(*outside)
        assert refused.status_code == 422
        assert refused.json()["error"]["code"] == "outside_home_window"
    # Once the host stops hosting, the leader sets any time.
    client.delete(f"{API}/me/home-offers/{home_id}", headers=headers_of(client, mia))
    assert set_meeting("monday", "19:30", "21:30").status_code == 200
    check_rules(session)


@pytest.mark.parametrize(
    "days",
    [[], ["thursday", "thursday"], ["someday"]],
)
def test_a_home_gives_each_of_its_days_once(
    client: TestClient, world: World, days: list[str]
) -> None:
    body = {**HOME_WHEN, "days": days}
    assert offer_home(client, add_member(world, "provider"), body).status_code == 422


def test_a_home_window_finishes_after_it_starts(client: TestClient, world: World) -> None:
    made = offer_home(client, add_member(world, "provider"), when("thursday", "22:00", "18:00"))
    assert made.status_code == 422


def test_each_church_pairs_its_own_volunteers(
    client: TestClient, session: Session, world: World
) -> None:
    church, group, admin = world.add_church("Hope Church")
    hope_admin = Member(admin, secrets.token_urlsafe(16))
    admin.password_hash = hash_password(hope_admin.password)
    session.flush()
    sam = add_member(world, "provider", church_id=church.id, home_group_id=group.id)
    mia = add_member(world, "provider", church_id=church.id, home_group_id=group.id)
    leader_offer = offer_to_lead(client, sam).json()["id"]
    home_id = offer_home(client, mia).json()["id"]
    owner = owner_member(world)
    assert client.get(f"{API}/volunteers", headers=headers_of(client, owner)).json() == {
        "leaders": [],
        "homes": [],
        "groups": [],
    }
    assert pair(client, owner, leader_offer, home_id).status_code == 404
    assert pair(client, hope_admin, leader_offer, home_id).status_code == 201
    check_rules(session)


def test_a_host_who_stops_hosting_leaves_the_group_its_details_and_the_admin_is_told(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    sam = add_member(world, "provider")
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
    sam = add_member(world, "provider")
    mia = add_member(world, "provider")
    home_id = offer_home(client, mia).json()["id"]
    pair(client, owner, offer_to_lead(client, sam).json()["id"], home_id)
    spare = offer_home(client, mia, when("monday", "19:00", "21:00"))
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
    sam = add_member(world, "provider")
    offer_to_lead(client, sam)
    sam.person.status = "verifier"  # as a succession would make them
    world.add_group(sam.person, "Sam's group")
    session.flush()
    offer = session.scalar(select(LeaderOffer).where(LeaderOffer.person_id == sam.person.id))
    assert offer is not None and offer.closed_at is not None


def test_a_home_offered_while_applying_goes_with_its_host_to_another_church(
    client: TestClient, session: Session, world: World
) -> None:
    """Found by the random walk: a home offered in one church, whose host then chose a group in
    another, was paired into the first church and failed on the database."""
    _, other_group, _ = world.add_church()
    ann = add_member(world, "pending")
    home = offer_home(client, ann).json()["id"]
    moved = client.put(
        f"{API}/me/application",
        headers=headers_of(client, ann),
        json={"home_group_id": str(other_group.id)},
    )
    assert moved.status_code in (200, 204), moved.text
    offer = session.get_one(HomeOffer, home)
    assert offer.church_id == other_group.church_id
    sam = add_member(world, "provider")
    leader = offer_to_lead(client, sam).json()["id"]
    owner = owner_member(world)
    assert pair(client, owner, leader, home).status_code == 404  # not in the first church now

    # And if an offer is ever left behind in the old church, pairing refuses it plainly.
    offer.church_id = world.church.id
    session.get_one(Person, ann.person.id).status = "searcher"
    session.flush()
    refused = pair(client, owner, leader, home)
    assert refused.status_code == 409, refused.text
    assert refused.json()["error"]["code"] == "host_not_admitted"
