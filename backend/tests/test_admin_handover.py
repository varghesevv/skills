"""An ADMIN asks the OWNER to let them hand over; the OWNER accepts or declines."""

import secrets
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models import AdminHandoverRequest, Church, HomeGroup, Notification, Person
from tests.api_helpers import API
from tests.test_admin_succession import Second
from tests.test_admission import headers_of, owner_member
from tests.test_person_auth import Member
from tests.trust_helpers import World, check_rules, make_person

pytestmark = pytest.mark.db

URL = f"{API}/admin-handover"


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def ask(client: TestClient, who: Member, body: dict[str, Any]) -> Any:
    return client.post(URL, headers=headers_of(client, who), json=body)


def body_for(new_admin: Member, leader: Member | None = None, **extra: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"new_admin_id": str(new_admin.person.id)}
    if leader is not None:
        body["successor_leader_id"] = str(leader.person.id)
    body.update(extra)
    return body


def member(second: Second, status: str, **extra: Any) -> Member:
    """A person of the second church who can sign in."""
    password = secrets.token_urlsafe(16)
    found = second.person(status, **extra)
    found.person.password_hash = hash_password(password)
    second.world.session.flush()
    return Member(found.person, password)


def kinds(session: Session, who: Person) -> list[str]:
    return [
        n.kind
        for n in session.scalars(select(Notification).where(Notification.person_id == who.id))
    ]


def test_the_owner_accepts_and_every_role_moves_in_one_step(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()  # the leader of another group becomes the ADMIN
    anna = second.person("searcher")  # a member of the ADMIN's group leads it from now on
    created = ask(
        client,
        second.admin,
        body_for(lena, anna, former_admin_status="searcher", reason="Moving abroad"),
    )
    assert created.status_code == 201, created.text
    assert created.json()["reason"] == "Moving abroad"
    assert "admin_handover_requested" in kinds(session, owner.person)
    session.refresh(second.admin.person)
    assert second.admin.person.status == "admin"  # nothing moves until the OWNER accepts
    listed = client.get(URL, headers=headers_of(client, owner))
    assert [r["id"] for r in listed.json()["items"]] == [created.json()["id"]]

    done = client.post(f"{URL}/{created.json()['id']}/accept", headers=headers_of(client, owner))
    assert done.status_code == 204, done.text
    for person in (second.admin.person, lena.person, anna.person):
        session.refresh(person)
    church = session.get(Church, second.church.id, populate_existing=True)
    group = session.get(HomeGroup, second.group.id, populate_existing=True)
    assert church is not None and group is not None
    assert church.admin_id == lena.person.id and lena.person.status == "admin"
    assert group.leader_id == anna.person.id and anna.person.status == "verifier"
    assert second.admin.person.status == "searcher"
    assert second.admin.person.status_set_by_id == owner.person.id
    request = session.get(AdminHandoverRequest, created.json()["id"], populate_existing=True)
    assert request is not None and request.outcome == "accepted"
    assert client.get(URL, headers=headers_of(client, owner)).json()["items"] == []
    check_rules(session)


def test_the_new_admin_from_the_group_can_also_lead_it(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    second = Second(world)
    anna = second.person("provider")
    created = ask(client, second.admin, body_for(anna, anna))
    assert created.status_code == 201, created.text
    done = client.post(f"{URL}/{created.json()['id']}/accept", headers=headers_of(client, owner))
    assert done.status_code == 204, done.text
    session.refresh(anna.person)
    assert anna.person.status == "admin"
    group = session.get(HomeGroup, second.group.id, populate_existing=True)
    assert group is not None and group.leader_id == anna.person.id
    check_rules(session)


def test_a_group_with_others_needs_a_new_leader(client: TestClient, world: World) -> None:
    owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()
    second.person("searcher")  # someone else is in the ADMIN's group
    response = ask(client, second.admin, body_for(lena))
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "successor_required"


@pytest.mark.parametrize("status", ["pending", "revoked"])
def test_the_new_admin_must_be_a_member(client: TestClient, world: World, status: str) -> None:
    owner_member(world)
    second = Second(world)
    extra = (
        {"home_group_id": None, "last_home_group_id": second.group.id}
        if status == "revoked"
        else {}
    )
    someone = second.person(status, **extra)
    response = ask(client, second.admin, body_for(someone))
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "successor_not_member"


def test_the_new_admin_must_be_in_the_church(client: TestClient, world: World) -> None:
    owner_member(world)
    second = Second(world)
    church, group, _ = world.add_church("Grace Church")  # a member of another church
    stranger = Member(make_person(church, group, "searcher"), "")
    world.session.add(stranger.person)
    world.session.flush()
    response = ask(client, second.admin, body_for(stranger))
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "successor_not_member"


def test_only_an_admin_asks(client: TestClient, world: World) -> None:
    owner = owner_member(world)
    second = Second(world)
    anna = member(second, "searcher")
    assert ask(client, owner, body_for(anna)).status_code == 403  # the OWNER hands over instead
    assert ask(client, anna, body_for(anna)).status_code == 403


def test_one_open_request_at_a_time(client: TestClient, world: World) -> None:
    owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()
    assert ask(client, second.admin, body_for(lena)).status_code == 201
    again = ask(client, second.admin, body_for(lena))
    assert again.status_code == 409
    assert again.json()["error"]["code"] == "admin_handover_open"


def test_the_owner_declines_and_nothing_changes(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()
    created = ask(client, second.admin, body_for(lena)).json()
    response = client.post(f"{URL}/{created['id']}/decline", headers=headers_of(client, owner))
    assert response.status_code == 204, response.text
    session.refresh(second.admin.person)
    assert second.admin.person.status == "admin"
    assert "admin_handover_declined" in kinds(session, second.admin.person)
    mine = client.get(f"{URL}/mine", headers=headers_of(client, second.admin))
    assert mine.json()["request"] is None
    again = client.post(f"{URL}/{created['id']}/accept", headers=headers_of(client, owner))
    assert again.status_code == 409 and again.json()["error"]["code"] == "not_open"


def test_the_admin_withdraws(client: TestClient, session: Session, world: World) -> None:
    owner = owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()
    created = ask(client, second.admin, body_for(lena)).json()
    mine = client.get(f"{URL}/mine", headers=headers_of(client, second.admin))
    assert mine.json()["request"]["new_admin"]["id"] == str(lena.person.id)
    response = client.post(
        f"{URL}/{created['id']}/withdraw", headers=headers_of(client, second.admin)
    )
    assert response.status_code == 204, response.text
    assert "admin_handover_withdrawn" in kinds(session, owner.person)
    assert ask(client, second.admin, body_for(lena)).status_code == 201  # may ask again


def test_accepting_fails_when_someone_named_is_no_longer_eligible(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    second = Second(world)
    anna = second.person("searcher")
    created = ask(client, second.admin, body_for(anna, anna)).json()
    anna.person.status = "pending"  # Anna is no longer a member, as if she had been demoted
    session.flush()
    response = client.post(f"{URL}/{created['id']}/accept", headers=headers_of(client, owner))
    assert response.status_code == 409
    session.refresh(second.admin.person)
    assert second.admin.person.status == "admin"
    request = session.get(AdminHandoverRequest, created["id"], populate_existing=True)
    assert request is not None and request.outcome is None  # the OWNER declines it then


def test_only_the_owner_decides(client: TestClient, world: World) -> None:
    owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()
    created = ask(client, second.admin, body_for(lena)).json()
    for path in ("accept", "decline"):
        response = client.post(
            f"{URL}/{created['id']}/{path}", headers=headers_of(client, second.admin)
        )
        assert response.status_code == 403
    assert client.get(URL, headers=headers_of(client, second.admin)).status_code == 403
