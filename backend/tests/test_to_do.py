"""The small numbers on Leader, Admin and Owner: what waits for the person in each menu."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import AdminHandoverRequest, HandoverRequest, HomeGroup
from tests.api_helpers import API
from tests.test_admin_succession import Second
from tests.test_admission import headers_of, owner_member
from tests.test_person_auth import add_member
from tests.trust_helpers import World

pytestmark = pytest.mark.db

URL = f"{API}/me/to-do"


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def test_a_member_who_leads_nothing_has_nothing_to_do(client: TestClient, world: World) -> None:
    member = add_member(world, "searcher")
    assert client.get(URL, headers=headers_of(client, member)).json() == {
        "leader": 0,
        "admin": 0,
        "owner": 0,
    }


def test_a_leader_counts_their_applicants(
    client: TestClient, session: Session, world: World
) -> None:
    leader = add_member(world, "verifier")
    group = session.get(HomeGroup, leader.person.home_group_id)
    assert group is not None
    world.add_person("pending", group)
    world.add_person("pending", group)
    body = client.get(URL, headers=headers_of(client, leader)).json()
    assert body == {"leader": 2, "admin": 0, "owner": 0}


def test_the_owner_counts_the_admins_requests_and_an_admin_an_offered_handover(
    client: TestClient, session: Session, world: World
) -> None:
    owner = owner_member(world)
    second = Second(world)
    lena, _ = second.second_group()
    session.add(
        AdminHandoverRequest(
            admin_id=second.admin.person.id,
            church_id=second.church.id,
            new_admin_id=lena.person.id,
        )
    )
    session.add(HandoverRequest(owner_id=owner.person.id, new_owner_id=second.admin.person.id))
    session.flush()
    assert client.get(URL, headers=headers_of(client, owner)).json()["owner"] == 1
    admin = client.get(URL, headers=headers_of(client, second.admin)).json()
    assert admin["admin"] == 1 and admin["owner"] == 0
