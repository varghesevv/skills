"""Starting a home group: the request, the approval, and a group started at once."""

import secrets
import uuid
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.security import hash_password
from app.models import GroupRequest, HomeGroup, Notification, StatusChange
from app.services import group_requests, notifications
from tests.api_helpers import API, MEETING
from tests.test_admission import headers_of, leader, owner_member
from tests.test_person_auth import Member, add_member
from tests.trust_helpers import World, check_rules, make_person

pytestmark = pytest.mark.db

URL = f"{API}/group-requests"


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


MAP = "https://www.google.com/maps/place/Hilltop/@25.27,55.31,15z"


def ask(client: TestClient, who: Member, name: str = "Hilltop") -> Any:
    return client.post(
        URL,
        headers=headers_of(client, who),
        json={
            "group_name": name,
            "location": MAP,
            "meeting": MEETING,
            "area": "Al Barsha",
            "capacity": 12,
        },
    )


def decide(client: TestClient, who: Member, request_id: str, action: str) -> Any:
    return client.post(f"{URL}/{request_id}/{action}", headers=headers_of(client, who))


def kinds(session: Session, who: Member) -> list[str]:
    rows = session.scalars(select(Notification).where(Notification.person_id == who.person.id))
    return sorted(n.kind for n in rows)


def church_admin(world: World) -> Member:
    """The ADMIN of a second church (the first church's ADMIN is the OWNER)."""
    church, _, admin = world.add_church("Hope Church")
    member = Member(admin, secrets.token_urlsafe(16))
    admin.password_hash = hash_password(member.password)
    world.session.flush()
    return member


# --- asking -------------------------------------------------------------------------------------


def test_a_member_asks_and_the_admin_is_told(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    response = ask(client, member)
    assert response.status_code == 201
    body = response.json()
    assert body["group"] is None
    assert body["request"]["state"] == "open"
    assert body["request"]["group_name"] == "Hilltop"
    assert body["request"]["requester"]["id"] == str(member.person.id)
    assert body["request"]["requester_leads_a_group"] is False
    admin_notes = session.scalars(
        select(Notification).where(Notification.person_id == world.owner.id)
    ).all()
    assert [(n.kind, n.subject_id) for n in admin_notes] == [
        ("group_request_new", member.person.id)
    ]
    assert session.scalars(select(HomeGroup).where(HomeGroup.name == "Hilltop")).first() is None


def test_the_requester_sees_their_own_requests_and_no_one_elses(
    client: TestClient, world: World
) -> None:
    mine, other = add_member(world, "searcher"), add_member(world, "provider")
    ask(client, mine, "Hilltop")
    ask(client, other, "Harbour")
    own = client.get(URL, headers=headers_of(client, mine)).json()["items"]
    assert [r["group_name"] for r in own] == ["Hilltop"]


@pytest.mark.parametrize("status", ["pending", "revoked"])
def test_only_admitted_people_ask(client: TestClient, world: World, status: str) -> None:
    extra = {"last_home_group_id": world.group.id} if status == "revoked" else {}
    response = ask(client, add_member(world, status, **extra))
    assert response.status_code == 403
    assert response.json()["error"]["code"] in ("not_admitted", "account_revoked")
    assert (
        client.post(
            URL,
            json={
                "group_name": "Hilltop",
                "location": MAP,
                "meeting": MEETING,
                "area": "Al Barsha",
                "capacity": 12,
            },
        ).status_code
        == 401
    )


def test_one_open_request_at_a_time_and_a_name_that_is_free(
    client: TestClient, world: World
) -> None:
    member = add_member(world, "provider")
    assert ask(client, member).status_code == 201
    again = ask(client, member, "Harbour")
    assert again.status_code == 409 and again.json()["error"]["code"] == "request_open"
    taken = ask(client, add_member(world, "searcher"), world.group.name.upper())
    assert taken.status_code == 409 and taken.json()["error"]["code"] == "group_name_taken"
    assert ask(client, add_member(world, "searcher"), " ").status_code == 422


# --- the ADMIN or the OWNER starts a group at once -----------------------------------------------


def test_an_admin_without_a_group_of_their_own_starts_one_at_once(
    client: TestClient, session: Session, world: World
) -> None:
    # The ADMIN of a second church led its first group, then handed it on: they stay a member.
    church, group, admin = world.add_church("Hope Church")
    successor = make_person(church, group, "verifier")
    session.add(successor)
    session.flush()
    group.leader_id = successor.id
    password = secrets.token_urlsafe(16)
    admin.password_hash = hash_password(password)
    session.flush()
    check_rules(session)
    response = ask(client, Member(admin, password), "Lakeside")
    assert response.status_code == 201
    body = response.json()
    assert body["group"]["name"] == "Lakeside"
    assert body["request"]["state"] == "approved"
    session.refresh(admin)
    assert admin.status == "admin"  # their status does not change
    created = session.scalars(select(HomeGroup).where(HomeGroup.name == "Lakeside")).one()
    assert created.leader_id == admin.id and admin.home_group_id == created.id
    check_rules(session)


def test_an_owner_who_leads_a_lone_group_starts_another_and_the_old_one_closes(
    client: TestClient, session: Session, world: World
) -> None:
    old = world.group
    response = ask(client, owner_member(world), "Lakeside")
    assert response.status_code == 201 and response.json()["group"]["name"] == "Lakeside"
    session.refresh(old)
    assert old.closed_at is not None  # the OWNER was its only member
    session.refresh(world.owner)
    assert world.owner.home_group_id != old.id
    check_rules(session)


def test_an_owner_who_leads_a_group_with_members_names_a_successor(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")  # a member of the OWNER's group
    owner = owner_member(world)
    refused = ask(client, owner, "Lakeside")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "successor_required"
    assert session.scalars(select(GroupRequest)).first() is None
    done = client.post(
        URL,
        headers=headers_of(client, owner),
        json={
            "group_name": "Lakeside",
            "location": MAP,
            "meeting": MEETING,
            "area": "Al Barsha",
            "capacity": 12,
            "successor_id": str(member.person.id),
        },
    )
    assert done.status_code == 201
    session.refresh(world.group)
    session.refresh(member.person)
    assert world.group.leader_id == member.person.id and member.person.status == "verifier"
    check_rules(session)


# --- deciding -----------------------------------------------------------------------------------


def test_the_admin_approves_and_the_member_leads_a_new_group(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    owner = owner_member(world)
    request_id = ask(client, member).json()["request"]["id"]
    response = decide(client, owner, request_id, "approve")
    assert response.status_code == 200
    group = session.scalars(select(HomeGroup).where(HomeGroup.name == "Hilltop")).one()
    assert response.json()["group"] == {"id": str(group.id), "name": "Hilltop"}
    session.refresh(member.person)
    person = member.person
    assert (person.status, person.home_group_id) == ("verifier", group.id)
    assert group.leader_id == person.id and person.status_set_by_id == owner.person.id
    change = session.scalars(select(StatusChange).where(StatusChange.person_id == person.id)).one()
    assert (change.kind, change.from_status, change.to_status, change.changed_by_id) == (
        "appoint",
        "provider",
        "verifier",
        owner.person.id,
    )
    assert "group_request_approved" in kinds(session, member)
    assert session.get(GroupRequest, request_id).state == "approved"  # type: ignore[union-attr]
    # They lead now: the leader's screens work.
    assert (
        client.get(f"{API}/verifier/applicants", headers=headers_of(client, member)).status_code
        == 200
    )
    check_rules(session)


def test_a_searcher_becomes_a_verifier_too(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "searcher")
    request_id = ask(client, member).json()["request"]["id"]
    decide(client, owner_member(world), request_id, "approve")
    session.refresh(member.person)
    assert member.person.status == "verifier"


def test_the_admin_declines_and_the_member_may_ask_again(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    request_id = ask(client, member).json()["request"]["id"]
    assert decide(client, owner_member(world), request_id, "decline").status_code == 204
    session.refresh(member.person)
    assert member.person.status == "provider"
    assert "group_request_declined" in kinds(session, member)
    assert ask(client, member, "Harbour").status_code == 201
    states = [
        r["state"] for r in client.get(URL, headers=headers_of(client, member)).json()["items"]
    ]
    assert sorted(states) == ["declined", "open"]


def test_a_request_is_decided_once(client: TestClient, world: World) -> None:
    member = add_member(world, "provider")
    owner = owner_member(world)
    request_id = ask(client, member).json()["request"]["id"]
    assert decide(client, owner, request_id, "approve").status_code == 200
    for action in ("approve", "decline"):
        again = decide(client, owner, request_id, action)
        assert again.status_code == 409 and again.json()["error"]["code"] == "not_open"


def test_who_may_decide_and_see_the_open_requests(client: TestClient, world: World) -> None:
    member = add_member(world, "provider")
    request_id = ask(client, member).json()["request"]["id"]
    # Not leaders of the church: a VERIFIER, a provider.
    lead, _ = leader(world)
    for who in (lead, add_member(world, "provider")):
        assert decide(client, who, request_id, "approve").status_code == 403
    # An ADMIN of another church does not see it or decide it.
    other = church_admin(world)
    assert client.get(URL, headers=headers_of(client, other)).json()["items"] == []
    assert decide(client, other, request_id, "approve").status_code == 404
    unknown = "00000000-0000-4000-8000-000000000000"
    assert decide(client, owner_member(world), unknown, "approve").status_code == 404
    # The church's ADMIN (here the OWNER) sees it.
    seen = client.get(URL, headers=headers_of(client, owner_member(world))).json()["items"]
    assert [r["id"] for r in seen] == [request_id]


def test_a_leader_asks_to_step_down_first(
    client: TestClient, session: Session, world: World
) -> None:
    lead, group = leader(world)
    refused = ask(client, lead, "Lakeside")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "leads_a_group"
    assert session.scalars(select(GroupRequest)).all() == []


def test_a_requester_who_became_a_leader_meanwhile_is_not_approved(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    created = ask(client, member, "Lakeside").json()["request"]
    assert created["requester_leads_a_group"] is False
    assert created["requester_group"] == {"id": str(world.group.id), "name": world.group.name}
    old_group = world.add_group(member.person, "Quicker")  # they lead another group now
    listed = client.get(URL, headers=headers_of(client, owner_member(world))).json()["items"]
    assert listed[0]["requester_leads_a_group"] is True
    assert listed[0]["requester_group"] == {"id": str(old_group.id), "name": "Quicker"}
    refused = decide(client, owner_member(world), created["id"], "approve")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "leads_a_group"
    session.refresh(member.person)
    assert member.person.home_group_id == old_group.id  # nothing moved


def test_a_requester_who_left_or_was_revoked_cannot_be_made_leader(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    request_id = ask(client, member).json()["request"]["id"]
    member.person.status = "revoked"
    member.person.last_home_group_id = member.person.home_group_id
    member.person.home_group_id = None
    session.flush()
    refused = decide(client, owner_member(world), request_id, "approve")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "requester_unavailable"


def test_a_name_taken_meanwhile_is_refused_at_approval(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    request_id = ask(client, member, "Hilltop").json()["request"]["id"]
    world.add_group(add_member(world, "provider").person, "hilltop")  # taken in the meantime
    refused = decide(client, owner_member(world), request_id, "approve")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "group_name_taken"


def test_the_new_kinds_are_known(session: Session) -> None:
    assert {"group_request_new", "group_request_approved", "group_request_declined"} <= set(
        notifications.KINDS
    )


def test_the_list_is_paged(client: TestClient, world: World) -> None:
    for n in range(3):
        ask(client, add_member(world, "provider"), f"Group {n}")
    owner = owner_member(world)
    page = client.get(
        URL, headers=headers_of(client, owner), params={"limit": 2, "offset": 1}
    ).json()
    assert len(page["items"]) == 2 and page["total"] == 3
    assert (
        client.get(URL, headers=headers_of(client, owner), params={"limit": 101}).status_code == 422
    )
    assert (
        client.get(URL, headers=headers_of(client, owner), params={"offset": -1}).status_code == 422
    )


def test_a_name_taken_at_the_same_moment_is_refused_by_the_database(
    client: TestClient, session: Session, world: World, monkeypatch: pytest.MonkeyPatch
) -> None:
    member = add_member(world, "provider")
    request_id = ask(client, member, "Hilltop").json()["request"]["id"]
    world.add_group(add_member(world, "provider").person, "hilltop")
    # The check says the name is free (as it would if the other group were made a moment later);
    # the unique index of open names still refuses it, and nothing is half done.
    monkeypatch.setattr("app.services.group_requests._name_taken", lambda *_: False)
    refused = decide(client, owner_member(world), request_id, "approve")
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "group_name_taken"
    session.refresh(member.person)
    assert member.person.status == "provider"
    assert session.get(GroupRequest, request_id).state == "open"  # type: ignore[union-attr]


def test_an_admin_revoked_while_deciding_decides_nothing(session: Session, world: World) -> None:
    member = add_member(world, "provider")
    request = GroupRequest(
        requester_id=member.person.id, church_id=world.church.id, group_name="Hilltop"
    )
    session.add(request)
    stale = add_member(world, "provider").person  # in the database a PROVIDER, not an ADMIN
    session.flush()
    session.expunge(stale)
    stale.status = "owner"  # what the request thought it was when it was authorised
    with pytest.raises(ApiError) as caught:
        group_requests.approve(session, stale, request.id)
    assert caught.value.status_code == 403


def test_a_member_is_not_said_to_lead_because_their_leader_leads(
    client: TestClient, world: World
) -> None:
    """A plain member of a group has a request waiting, and then their leader came to lead the
    group: only a requester who leads a group is said to lead one."""
    plain = add_member(world, "provider")
    ask(client, plain, "Harbour")
    other = add_member(world, "provider")
    ask(client, other, "Lakeside")
    group = world.add_group(other.person, "Quicker")
    plain.person.home_group_id = group.id
    world.session.flush()
    listed = client.get(URL, headers=headers_of(client, owner_member(world))).json()["items"]
    by_name = {row["requester"]["name"]: row for row in listed}
    assert by_name[plain.person.full_name]["requester_leads_a_group"] is False
    assert by_name[other.person.full_name]["requester_leads_a_group"] is True
    for row in listed:
        assert row["requester_group"] == {"id": str(group.id), "name": "Quicker"}


def test_a_request_gives_where_the_group_will_meet_and_the_group_gets_it(
    client: TestClient, session: Session, world: World
) -> None:
    member = add_member(world, "provider")
    missing = client.post(URL, headers=headers_of(client, member), json={"group_name": "Hilltop"})
    assert missing.status_code == 422
    blank = client.post(
        URL,
        headers=headers_of(client, member),
        json={"group_name": "Hilltop", "location": "  ", "meeting": MEETING, "area": "Al Barsha"},
    )
    assert blank.status_code == 422
    asked = ask(client, member)
    assert asked.json()["request"]["location"] == MAP
    owner = owner_member(world)
    approved = decide(client, owner, asked.json()["request"]["id"], "approve")
    assert approved.status_code == 200, approved.text
    group = session.scalars(select(HomeGroup).where(HomeGroup.name == "Hilltop")).one()
    assert group.location == MAP


def test_an_admin_who_starts_a_group_at_once_gives_it_its_location(
    client: TestClient, session: Session, world: World
) -> None:
    admin = church_admin(world)
    response = ask(client, admin, "Riverside")
    assert response.status_code == 201, response.text
    group = session.scalars(select(HomeGroup).where(HomeGroup.name == "Riverside")).one()
    assert group.location == MAP


def test_a_request_says_when_the_group_will_meet_and_the_group_gets_it(
    client: TestClient, world: World
) -> None:
    member = add_member(world, "provider")
    missing = client.post(
        URL, headers=headers_of(client, member), json={"group_name": "Hilltop", "location": MAP}
    )
    assert missing.status_code == 422
    asked = ask(client, member)
    assert asked.status_code == 201, asked.text
    when = {"day": "thursday", "starts": "19:30:00", "ends": "21:30:00"}
    assert asked.json()["request"]["meeting"] == when
    owner = owner_member(world)
    approved = decide(client, owner, asked.json()["request"]["id"], "approve")
    assert approved.status_code == 200, approved.text
    group = world.session.get(HomeGroup, uuid.UUID(approved.json()["group"]["id"]))
    assert group is not None
    world.session.refresh(group)
    assert (group.meeting_day, str(group.meeting_starts), str(group.meeting_ends)) == (
        "thursday",
        "19:30:00",
        "21:30:00",
    )


# --- the ADMIN appoints the leaders of their church (D-55) --------------------------------------


def _start_for(client: TestClient, who: Member, leader_id: object, name: str = "Marina") -> Any:
    return client.post(
        URL,
        headers=headers_of(client, who),
        json={
            "group_name": name,
            "location": MAP,
            "meeting": MEETING,
            "area": "Dubai Marina",
            "capacity": 8,
            "leader_id": str(leader_id),
        },
    )


def _member_of(world: World, church: Any, group: HomeGroup, status: str) -> Member:
    password = secrets.token_urlsafe(16)
    person = make_person(church, group, status, password_hash=hash_password(password))
    world.session.add(person)
    world.session.flush()
    return Member(person, password)


def test_the_admin_starts_a_group_with_a_member_as_its_leader(
    client: TestClient, session: Session, world: World
) -> None:
    sam = add_member(world, "searcher")  # in the OWNER's church, whose ADMIN the OWNER is
    owner = owner_member(world)
    response = _start_for(client, owner, sam.person.id)
    assert response.status_code == 201, response.text
    group = session.get(HomeGroup, uuid.UUID(response.json()["group"]["id"]))
    session.refresh(sam.person)
    assert group is not None and group.leader_id == sam.person.id
    assert group.capacity == 8 and group.area == "Dubai Marina"
    assert sam.person.home_group_id == group.id and sam.person.status == "verifier"
    assert sam.person.status_set_by_id == world.owner.id
    change = session.scalars(
        select(StatusChange).where(StatusChange.person_id == sam.person.id)
    ).one()
    assert (change.kind, change.to_status, change.changed_by_id) == (
        "appoint",
        "verifier",
        world.owner.id,
    )
    assert "leader_appointed" in kinds(session, sam)
    # The OWNER stays where they were.
    session.refresh(world.owner)
    assert world.owner.home_group_id == world.group.id
    check_rules(session)


def test_the_admin_of_another_church_appoints_its_leaders_and_the_owner_does_not(
    client: TestClient, session: Session, world: World
) -> None:
    church, group, admin_row = world.add_church("Hope Church")
    password = secrets.token_urlsafe(16)
    admin_row.password_hash = hash_password(password)
    admin = Member(admin_row, password)
    pia = _member_of(world, church, group, "provider")
    owner = owner_member(world)
    refused = _start_for(client, owner, pia.person.id)
    assert refused.status_code == 409 and refused.json()["error"]["code"] == "leader_unavailable"
    assert _start_for(client, admin, pia.person.id).status_code == 201
    session.refresh(pia.person)
    assert pia.person.status == "verifier"
    check_rules(session)


def test_the_owner_does_not_decide_another_churchs_requests(
    client: TestClient, world: World
) -> None:
    church, group, admin_row = world.add_church("Hope Church")
    password = secrets.token_urlsafe(16)
    admin_row.password_hash = hash_password(password)
    admin = Member(admin_row, password)
    member = _member_of(world, church, group, "provider")
    request_id = ask(client, member).json()["request"]["id"]
    owner = owner_member(world)
    assert client.get(URL, headers=headers_of(client, owner)).json()["items"] == []
    assert decide(client, owner, request_id, "approve").status_code == 404
    seen = client.get(URL, headers=headers_of(client, admin)).json()["items"]
    assert [r["id"] for r in seen] == [request_id]
    assert decide(client, admin, request_id, "approve").status_code == 200


@pytest.mark.parametrize("who", ["pending", "verifier", "self", "closed"])
def test_the_leader_named_is_an_admitted_member_who_leads_nothing(
    client: TestClient, session: Session, world: World, who: str
) -> None:
    owner = owner_member(world)
    if who == "self":
        target: Any = world.owner.id
    elif who == "verifier":
        lead, _ = leader(world)
        target = lead.person.id
    else:
        person = add_member(world, "pending" if who == "pending" else "provider").person
        if who == "closed":
            from datetime import UTC, datetime

            person.closed_at = datetime.now(UTC)
            person.home_group_id = None
            person.full_name = person.email = person.mobile_number = None
            person.password_hash = None
            session.flush()
        target = person.id
    response = _start_for(client, owner, target)
    assert response.status_code == 409, response.text
    assert response.json()["error"]["code"] == "leader_unavailable"


@pytest.mark.parametrize("status", ["searcher", "provider", "verifier"])
def test_only_the_admin_names_a_leader(client: TestClient, world: World, status: str) -> None:
    asker = leader(world)[0] if status == "verifier" else add_member(world, status)
    other = add_member(world, "provider")
    response = _start_for(client, asker, other.person.id)
    assert response.status_code == 403


def test_a_leader_and_a_successor_are_not_named_together(client: TestClient, world: World) -> None:
    sam = add_member(world, "searcher")
    response = client.post(
        URL,
        headers=headers_of(client, owner_member(world)),
        json={
            "group_name": "Marina",
            "location": MAP,
            "meeting": MEETING,
            "area": "Dubai Marina",
            "leader_id": str(sam.person.id),
            "successor_id": str(sam.person.id),
        },
    )
    assert response.status_code == 422
