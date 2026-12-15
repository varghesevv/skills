"""Admitting someone confirms the conditions for their status (story S100, D-66).

docs/verification.md, "What verified means": there are searcher conditions, for everyone admitted,
and provider conditions, the extra ones for PROVIDER and above. The verifier ticks each condition
for the status they admit to; the server refuses an admission that does not confirm every one, and
the history keeps the wording.
"""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Person, StatusChange, VerificationCondition, Vouch
from tests.test_admission import get, headers_of, leader, post
from tests.test_endpoint_matrix import code_of
from tests.test_person_auth import add_member
from tests.trust_helpers import World

pytestmark = pytest.mark.db

CONDITIONS = ["Attends a home group", "Is known to the leader"]
PROVIDER_CONDITIONS = ["Has a credible testimony"]


@pytest.fixture
def world(session: Session) -> World:
    world = World(session)
    for applies_to, wordings in (("searcher", CONDITIONS), ("provider", PROVIDER_CONDITIONS)):
        for position, wording in enumerate(wordings, start=1):
            session.add(
                VerificationCondition(applies_to=applies_to, position=position, wording=wording)
            )
    session.flush()
    return world


LISTED = [
    {"applies_to": "searcher", "position": 1, "wording": CONDITIONS[0]},
    {"applies_to": "searcher", "position": 2, "wording": CONDITIONS[1]},
    {"applies_to": "provider", "position": 1, "wording": PROVIDER_CONDITIONS[0]},
]


def test_leaders_read_the_conditions_in_order(client: TestClient, world: World) -> None:
    lead, _ = leader(world)
    body = get(client, lead, "/conditions").json()
    assert body["items"] == LISTED
    searcher = add_member(world, "searcher")
    assert get(client, searcher, "/conditions").status_code == 403


def test_anyone_who_has_joined_reads_them_in_the_trust_model(
    client: TestClient, world: World
) -> None:
    applicant = add_member(world, "pending")
    response = client.get("/api/v1/trust-model/conditions", headers=headers_of(client, applicant))
    assert response.json()["items"] == LISTED
    assert client.get("/api/v1/trust-model/conditions").status_code == 401


@pytest.mark.parametrize(
    "confirmed",
    [
        None,
        [],
        [CONDITIONS[0]],
        list(reversed(CONDITIONS)),
        [*CONDITIONS, "Something else"],
        [*CONDITIONS, *PROVIDER_CONDITIONS],  # a searcher is not asked for a testimony
    ],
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


def test_a_searcher_is_admitted_without_a_testimony(client: TestClient, world: World) -> None:
    lead, group = leader(world)
    applicant = add_member(world, "pending", group=group, requested_status="searcher")
    response = post(
        client,
        lead,
        f"/people/{applicant.person.id}/admit",
        to="searcher",
        confirmed_conditions=CONDITIONS,
    )
    assert response.status_code == 200, response.text


@pytest.mark.parametrize("start", ["pending", "searcher"])
def test_a_provider_confirms_both_lists(
    client: TestClient, world: World, session: Session, start: str
) -> None:
    lead, group = leader(world)
    applicant = add_member(world, start, group=group, requested_status="provider")
    voucher = add_member(world, "provider")
    session.add(Vouch(applicant_id=applicant.person.id, voucher_id=voucher.person.id))
    session.flush()
    url = f"/people/{applicant.person.id}/admit"
    only_searcher = post(client, lead, url, to="provider", confirmed_conditions=CONDITIONS)
    assert (only_searcher.status_code, code_of(only_searcher)) == (409, "conditions_not_confirmed")
    both = [*CONDITIONS, *PROVIDER_CONDITIONS]
    response = post(client, lead, url, to="provider", confirmed_conditions=both)
    assert response.status_code == 200, response.text
    row = session.scalars(
        select(StatusChange).where(
            StatusChange.person_id == applicant.person.id, StatusChange.to_status == "provider"
        )
    ).one()
    assert row.confirmed_conditions == both


def test_a_christian_searcher_is_admitted_with_both_lists(
    client: TestClient, world: World, session: Session
) -> None:
    """A searcher whose provider conditions are confirmed too is a Christian searcher (D-67)."""
    lead, group = leader(world)
    applicant = add_member(world, "pending", group=group, requested_status="searcher")
    url = f"/people/{applicant.person.id}/admit"
    short = post(client, lead, url, to="searcher", testimony=True, confirmed_conditions=CONDITIONS)
    assert (short.status_code, code_of(short)) == (409, "conditions_not_confirmed")
    both = [*CONDITIONS, *PROVIDER_CONDITIONS]
    response = post(client, lead, url, to="searcher", testimony=True, confirmed_conditions=both)
    assert response.status_code == 200, response.text
    assert response.json()["testimony_confirmed"] is True
    person = session.get(Person, applicant.person.id)
    assert person is not None and person.status == "searcher" and person.testimony_confirmed
    row = session.scalars(
        select(StatusChange).where(
            StatusChange.person_id == applicant.person.id, StatusChange.kind == "admit"
        )
    ).one()
    assert row.confirmed_conditions == both


def test_a_leader_confirms_a_searchers_testimony_later(
    client: TestClient, world: World, session: Session
) -> None:
    lead, group = leader(world)
    searcher = add_member(world, "searcher", group=group)
    url = f"/people/{searcher.person.id}/testimony"
    wrong = post(client, lead, url, confirmed_conditions=CONDITIONS)
    assert (wrong.status_code, code_of(wrong)) == (409, "conditions_not_confirmed")
    response = post(client, lead, url, confirmed_conditions=PROVIDER_CONDITIONS)
    assert response.status_code == 200, response.text
    assert response.json() | {"id": None} == {
        "id": None,
        "status": "searcher",
        "requested_status": None,
        "testimony_confirmed": True,
    }
    row = session.scalars(
        select(StatusChange).where(
            StatusChange.person_id == searcher.person.id, StatusChange.kind == "testimony"
        )
    ).one()
    assert (row.from_status, row.to_status, row.changed_by_id) == (
        "searcher",
        "searcher",
        lead.person.id,
    )
    assert row.confirmed_conditions == PROVIDER_CONDITIONS
    again = post(client, lead, url, confirmed_conditions=PROVIDER_CONDITIONS)
    assert (again.status_code, code_of(again)) == (409, "already_confirmed")
    detail = get(client, lead, f"/people/{searcher.person.id}").json()
    assert detail["testimony_confirmed"] is True
    assert detail["history"][0]["kind"] == "testimony"


@pytest.mark.parametrize("status", ["pending", "provider"])
def test_only_a_searchers_testimony_is_confirmed(
    client: TestClient, world: World, status: str
) -> None:
    lead, group = leader(world)
    person = add_member(world, status, group=group)
    url = f"/people/{person.person.id}/testimony"
    response = post(client, lead, url, confirmed_conditions=PROVIDER_CONDITIONS)
    assert (response.status_code, code_of(response)) == (409, "not_searcher")


def test_a_leader_confirms_only_in_their_scope(client: TestClient, world: World) -> None:
    lead, _ = leader(world)
    elsewhere = add_member(world, "searcher")
    url = f"/people/{elsewhere.person.id}/testimony"
    response = post(client, lead, url, confirmed_conditions=PROVIDER_CONDITIONS)
    assert response.status_code == 404
