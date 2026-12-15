"""Admitting someone confirms every verification condition (story S100).

docs/verification.md, "What verified means": the verifier ticks each condition; the server refuses
an admission that does not confirm every current one, and the history keeps the wording.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Person, StatusChange, VerificationCondition
from tests.test_admission import get, headers_of, leader, post
from tests.test_endpoint_matrix import code_of
from tests.test_person_auth import add_member
from tests.trust_helpers import World

pytestmark = pytest.mark.db

CONDITIONS = ["Attends a home group", "Is known to the leader"]


@pytest.fixture
def world(session: Session) -> World:
    world = World(session)
    for position, wording in enumerate(CONDITIONS, start=1):
        session.add(VerificationCondition(position=position, wording=wording))
    session.flush()
    return world


def test_leaders_read_the_conditions_in_order(client: TestClient, world: World) -> None:
    lead, _ = leader(world)
    body = get(client, lead, "/conditions").json()
    assert body["items"] == [
        {"position": 1, "wording": CONDITIONS[0]},
        {"position": 2, "wording": CONDITIONS[1]},
    ]
    searcher = add_member(world, "searcher")
    assert get(client, searcher, "/conditions").status_code == 403


def test_anyone_who_has_joined_reads_them_in_the_trust_model(
    client: TestClient, world: World
) -> None:
    applicant = add_member(world, "pending")
    response = client.get("/api/v1/trust-model/conditions", headers=headers_of(client, applicant))
    assert response.json()["items"] == [
        {"position": 1, "wording": CONDITIONS[0]},
        {"position": 2, "wording": CONDITIONS[1]},
    ]
    assert client.get("/api/v1/trust-model/conditions").status_code == 401


@pytest.mark.parametrize(
    "confirmed",
    [None, [], [CONDITIONS[0]], list(reversed(CONDITIONS)), [*CONDITIONS, "Something else"]],
)
def test_an_admission_without_every_condition_is_refused(
    client: TestClient, world: World, confirmed: list[str] | None
) -> None:
    lead, group = leader(world)
    applicant = add_member(world, "pending", group=group, requested_status="searcher")
    body = {"to": "searcher"} | ({} if confirmed is None else {"confirmed_conditions": confirmed})
    response = post(client, lead, f"/people/{applicant.person.id}/admit", **body)
    assert (response.status_code, code_of(response)) == (409, "conditions_not_confirmed")
    world.session.refresh(applicant.person)
    assert applicant.person.status == "pending"


def test_the_history_keeps_the_wording_confirmed(
    client: TestClient, world: World, session: Session
) -> None:
    lead, group = leader(world)
    applicant = add_member(world, "pending", group=group, requested_status="searcher")
    response = post(
        client,
        lead,
        f"/people/{applicant.person.id}/admit",
        to="searcher",
        confirmed_conditions=[f"  {CONDITIONS[0]}", CONDITIONS[1]],
    )
    assert response.status_code == 200, response.text
    person = session.get(Person, applicant.person.id)
    assert person is not None and person.status == "searcher"
    row = session.scalars(
        select(StatusChange).where(
            StatusChange.person_id == applicant.person.id, StatusChange.kind == "admit"
        )
    ).one()
    assert row.confirmed_conditions == CONDITIONS
