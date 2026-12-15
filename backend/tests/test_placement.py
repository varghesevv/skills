"""Asking to be placed in a home group (docs/verification.md, "Joining", "Waiting to be placed")."""

import secrets
from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1 import churches
from app.core.security import hash_password
from app.models import Notification, Person
from app.services import rate_limit
from tests.api_helpers import API
from tests.test_admission import headers_of, leader, owner_member
from tests.test_person_auth import Member, add_member
from tests.trust_helpers import World, check_rules

pytestmark = pytest.mark.db

PLACEMENTS = f"{API}/placements"
CONDITIONS_URL = f"{API}/verifier/conditions"


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


@pytest.fixture(autouse=True)
def _fresh_limiters() -> None:
    churches.limiter.reset()
    rate_limit.signup_limiter.reset()
    rate_limit.link_lookup_limiter.reset()


def ask_to_be_placed(client: TestClient, world: World, **extra: Any) -> tuple[Any, Member | None]:
    body: dict[str, Any] = {
        "full_name": "Wendy Waiting",
        "email": f"waiting-{secrets.token_hex(4)}@example.com",
        "mobile_number": f"+9715{secrets.randbelow(10**8):08d}",
        "password": secrets.token_urlsafe(16),
        "requested_status": "searcher",
        "church_id": str(world.church.id),
        "placement_area": "  Jumeirah 1, near Mercato ",
        "introduction": "New in Dubai, at the church on Sundays.",
    }
    body.update(extra)
    response = client.post(f"{API}/auth/signup", json=body)
    if response.status_code != 201:
        return response, None
    person = world.session.get(Person, response.json()["id"])
    assert person is not None
    return response, Member(person, body["password"])


def test_someone_who_does_not_know_a_group_joins_the_church_and_every_leader_is_told(
    client: TestClient, session: Session, world: World
) -> None:
    hal, hal_group = leader(world)
    _, _, other_admin = world.add_church()  # another church's leader is not told
    plain = add_member(world, "provider")
    response, waiting = ask_to_be_placed(client, world)
    assert response.status_code == 201, response.text
    assert waiting is not None
    person = waiting.person
    session.refresh(person)
    assert (person.status, person.home_group_id, person.church_id) == (
        "pending",
        None,
        world.church.id,
    )
    assert person.placement_area == "Jumeirah 1, near Mercato"
    told = set(
        session.scalars(
            select(Notification.person_id).where(
                Notification.kind == "placement_new", Notification.subject_id == person.id
            )
        )
    )
    assert told == {world.owner.id, hal.person.id}
    assert other_admin.id not in told and plain.person.id not in told
    me = client.get(f"{API}/me", headers=headers_of(client, waiting)).json()
    assert me["home_group"] is None and me["placement_area"] == "Jumeirah 1, near Mercato"
    assert hal_group.id is not None
    check_rules(session)


@pytest.mark.parametrize(
    "change",
    [
        {"placement_area": None},  # a church without an area
        {"church_id": None},  # an area without a church
        {"placement_area": "x"},  # too short
        {"placement_area": "x" * 121},
    ],
)
def test_asking_to_be_placed_needs_the_church_and_an_area(
    client: TestClient, world: World, change: dict[str, Any]
) -> None:
    response, _ = ask_to_be_placed(client, world, **change)
    assert response.status_code == 422


def test_asking_to_be_placed_and_choosing_a_group_is_refused(
    client: TestClient, world: World
) -> None:
    response, _ = ask_to_be_placed(client, world, home_group_id=str(world.group.id))
    assert response.status_code == 422


def test_a_closed_church_cannot_be_asked(client: TestClient, world: World) -> None:
    church, _, _ = world.add_church()
    church.closed_at = datetime.now(UTC)
    world.session.flush()
    response, _ = ask_to_be_placed(client, world, church_id=str(church.id))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_choice"


def test_leaders_see_who_waits_and_the_first_to_take_them_wins(
    client: TestClient, session: Session, world: World
) -> None:
    hal, hal_group = leader(world)
    ivy, _ = leader(world)
    _, waiting = ask_to_be_placed(client, world)
    assert waiting is not None
    listed = client.get(PLACEMENTS, headers=headers_of(client, ivy))
    assert listed.status_code == 200, listed.text
    assert listed.json()["total"] == 1
    row = listed.json()["items"][0]
    assert row["id"] == str(waiting.person.id)
    assert row["area"] == "Jumeirah 1, near Mercato"
    assert row["introduction"] == "New in Dubai, at the church on Sundays."
    assert row["requested_status"] == "searcher"
    todo = client.get(f"{API}/me/to-do", headers=headers_of(client, hal)).json()
    assert todo["leader"] >= 1
    taken = client.post(f"{PLACEMENTS}/{waiting.person.id}/take", headers=headers_of(client, hal))
    assert taken.status_code == 200, taken.text
    assert taken.json()["home_group"] == str(hal_group.id)
    session.refresh(waiting.person)
    assert waiting.person.home_group_id == hal_group.id
    assert waiting.person.placement_area is None
    assert waiting.person.status == "pending"
    late = client.post(f"{PLACEMENTS}/{waiting.person.id}/take", headers=headers_of(client, ivy))
    assert late.status_code == 409
    assert late.json()["error"]["code"] == "not_waiting"
    assert client.get(PLACEMENTS, headers=headers_of(client, ivy)).json()["total"] == 0
    applicants = client.get(f"{API}/verifier/applicants", headers=headers_of(client, hal)).json()
    assert [a["id"] for a in applicants["items"]] == [str(waiting.person.id)]
    check_rules(session)


def test_only_leaders_of_the_same_church_see_and_take(client: TestClient, world: World) -> None:
    _, waiting = ask_to_be_placed(client, world)
    assert waiting is not None
    member = add_member(world, "provider")
    assert client.get(PLACEMENTS, headers=headers_of(client, member)).status_code == 403
    _, _, other = world.add_church()
    other_member = Member(other, secrets.token_urlsafe(16))
    other.password_hash = hash_password(other_member.password)
    world.session.flush()
    assert client.get(PLACEMENTS, headers=headers_of(client, other_member)).json()["total"] == 0
    refused = client.post(
        f"{PLACEMENTS}/{waiting.person.id}/take", headers=headers_of(client, other_member)
    )
    assert refused.status_code == 409


def test_a_full_group_cannot_take_them(client: TestClient, world: World) -> None:
    hal, group = leader(world)
    group.capacity = 1  # Hal alone fills it
    world.session.flush()
    _, waiting = ask_to_be_placed(client, world)
    assert waiting is not None
    refused = client.post(f"{PLACEMENTS}/{waiting.person.id}/take", headers=headers_of(client, hal))
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "group_full"
    world.session.refresh(waiting.person)
    assert waiting.person.placement_area is not None


def test_nobody_admits_someone_still_waiting(client: TestClient, world: World) -> None:
    owner = owner_member(world)
    _, waiting = ask_to_be_placed(client, world)
    assert waiting is not None
    conditions = client.get(CONDITIONS_URL, headers=headers_of(client, owner)).json()
    wording = [c["wording"] for c in conditions["items"] if c["applies_to"] == "searcher"]
    refused = client.post(
        f"{API}/verifier/people/{waiting.person.id}/admit",
        headers=headers_of(client, owner),
        json={"to": "searcher", "confirmed_conditions": wording},
    )
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "not_placed"
    applicants = client.get(f"{API}/verifier/applicants", headers=headers_of(client, owner)).json()
    assert str(waiting.person.id) not in [a["id"] for a in applicants["items"]]


def test_choosing_a_group_ends_the_wait(client: TestClient, session: Session, world: World) -> None:
    _, waiting = ask_to_be_placed(client, world)
    assert waiting is not None
    changed = client.put(
        f"{API}/me/application",
        headers=headers_of(client, waiting),
        json={"home_group_id": str(world.group.id)},
    )
    assert changed.status_code in (200, 204), changed.text
    session.refresh(waiting.person)
    assert waiting.person.home_group_id == world.group.id
    assert waiting.person.placement_area is None
    check_rules(session)


def test_someone_waiting_can_be_vouched_for_leave_or_be_revoked(
    client: TestClient, session: Session, world: World
) -> None:
    _, waiting = ask_to_be_placed(client, world)
    assert waiting is not None
    link = client.get(f"{API}/me/vouch-link", headers=headers_of(client, waiting))
    assert link.status_code == 200, link.text
    voucher = add_member(world, "provider")
    info = client.post(
        f"{API}/vouch-links/lookup",
        headers=headers_of(client, voucher),
        json={"token": link.json()["token"]},
    )
    assert info.status_code == 200, info.text
    assert info.json()["home_group_name"] is None
    owner = owner_member(world)
    revoked = client.put(
        f"{API}/verifier/people/{waiting.person.id}/status",
        headers=headers_of(client, owner),
        json={"to": "revoked"},
    )
    assert revoked.status_code == 200, revoked.text
    session.refresh(waiting.person)
    assert waiting.person.placement_area is None
    _, leaving = ask_to_be_placed(client, world)
    assert leaving is not None
    closed = client.request(
        "DELETE",
        f"{API}/me",
        headers=headers_of(client, leaving),
        json={"password": leaving.password},
    )
    assert closed.status_code == 204, closed.text
    session.refresh(leaving.person)
    assert leaving.person.closed_at is not None and leaving.person.placement_area is None
    check_rules(session)
