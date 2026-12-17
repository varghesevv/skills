"""Suggesting a missing skill (D-63), and a provider's one skill (D-64).

A provider who cannot find their skill suggests it; it waits for the OWNER, who approves it,
perhaps under a corrected name, or declines it. Approved, it joins the list and becomes the
suggester's skill in place of the one they had. Either way the suggestion is gone and they are
told. A provider offers one skill.
"""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.labels import Label, SkillSuggestion
from app.models.trust import Notification
from tests.api_helpers import API
from tests.test_admission import headers_of
from tests.test_close_account import close
from tests.test_person_auth import Member, add_member
from tests.trust_helpers import World

pytestmark = pytest.mark.db


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


def suggest(client: TestClient, who: Member, name: str) -> Any:
    return client.post(
        f"{API}/freelancers/me/skill-suggestions",
        json={"name": name},
        headers=headers_of(client, who),
    )


def mine(client: TestClient, who: Member) -> list[dict[str, Any]]:
    body: list[dict[str, Any]] = client.get(
        f"{API}/freelancers/me/skill-suggestions", headers=headers_of(client, who)
    ).json()
    return body


def waiting(client: TestClient, owner: Member) -> list[dict[str, Any]]:
    response = client.get(f"{API}/labels/suggestions", headers=headers_of(client, owner))
    assert response.status_code == 200, response.text
    body: list[dict[str, Any]] = response.json()
    return body


def skill(session: Session, name: str) -> Label:
    return session.scalars(
        select(Label).where(Label.label_type == "skill", Label.label_name == name)
    ).one()


def level(session: Session, name: str) -> Label:
    return session.scalars(
        select(Label).where(Label.label_type == "skill_level", Label.label_name == name)
    ).one()


def put_labels(client: TestClient, who: Member, *selections: dict[str, Any]) -> Any:
    return client.put(
        f"{API}/freelancers/me/labels",
        json={"labels": list(selections)},
        headers=headers_of(client, who),
    )


def skills_of(client: TestClient, who: Member) -> list[tuple[str, str | None]]:
    body = client.get(f"{API}/freelancers/me", headers=headers_of(client, who)).json()
    return [
        (item["label"]["label_name"], item["level"]["label_name"] if item["level"] else None)
        for item in body["labels"]
        if item["label"]["label_type"] == "skill"
    ]


def kinds(session: Session, who: Member) -> list[str]:
    return list(
        session.scalars(select(Notification.kind).where(Notification.person_id == who.person.id))
    )


def test_a_provider_suggests_a_skill_and_the_owner_is_told(
    client: TestClient, world: World, session: Session
) -> None:
    owner = add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    response = suggest(client, provider, "  pet   sitting ")
    assert response.status_code == 201, response.text
    assert response.json()["name"] == "Pet sitting"
    assert [s["name"] for s in mine(client, provider)] == ["Pet sitting"]
    assert "skill_suggested" in kinds(session, owner)
    [row] = waiting(client, owner)
    assert (row["name"], row["person"]["id"]) == ("Pet sitting", str(provider.person.id))


def test_a_name_already_a_skill_or_waiting_is_refused(client: TestClient, world: World) -> None:
    add_member(world, "owner")
    first = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    second = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    assert suggest(client, first, "plumbing").json()["error"]["code"] == "label_exists"
    assert suggest(client, first, "Pet sitting").status_code == 201
    assert suggest(client, second, "PET SITTING").json()["error"]["code"] == "already_suggested"
    assert suggest(client, second, "x").status_code == 422


def test_a_searcher_who_has_not_applied_cannot_suggest(client: TestClient, world: World) -> None:
    searcher = add_member(world, "searcher")
    assert suggest(client, searcher, "Pet sitting").status_code == 403


def test_only_the_owner_sees_and_decides_suggestions(client: TestClient, world: World) -> None:
    add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    admin = add_member(world, "admin")
    sid = suggest(client, provider, "Pet sitting").json()["id"]
    assert (
        client.get(f"{API}/labels/suggestions", headers=headers_of(client, admin)).status_code
        == 403
    )
    approve = client.post(
        f"{API}/labels/suggestions/{sid}/approve", json={}, headers=headers_of(client, provider)
    )
    assert approve.status_code == 403


def test_approving_adds_the_skill_in_place_of_their_skill_at_their_level(
    client: TestClient, world: World, session: Session
) -> None:
    owner = add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    high = level(session, "High")
    put_labels(
        client,
        provider,
        {"label_id": str(skill(session, "Plumbing").id), "level_label_id": str(high.id)},
    )
    sid = suggest(client, provider, "Pet sitting").json()["id"]
    response = client.post(
        f"{API}/labels/suggestions/{sid}/approve",
        json={"label_name": "Pet care"},
        headers=headers_of(client, owner),
    )
    assert response.status_code == 200, response.text
    assert response.json()["label_name"] == "Pet care"
    assert skills_of(client, provider) == [("Pet care", "High")]
    assert waiting(client, owner) == []
    assert "skill_approved" in kinds(session, provider)


def test_approving_gives_someone_without_a_skill_the_first_level(
    client: TestClient, world: World
) -> None:
    owner = add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    sid = suggest(client, provider, "Pet sitting").json()["id"]
    client.post(
        f"{API}/labels/suggestions/{sid}/approve", json={}, headers=headers_of(client, owner)
    )
    assert skills_of(client, provider) == [("Pet sitting", "Standard")]


def test_declining_adds_nothing_and_tells_them(
    client: TestClient, world: World, session: Session
) -> None:
    owner = add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    sid = suggest(client, provider, "Pet sitting").json()["id"]
    response = client.post(
        f"{API}/labels/suggestions/{sid}/decline", headers=headers_of(client, owner)
    )
    assert response.status_code == 204
    assert session.scalars(select(Label).where(Label.label_name == "Pet sitting")).first() is None
    assert mine(client, provider) == []
    assert "skill_declined" in kinds(session, provider)
    again = client.post(
        f"{API}/labels/suggestions/{sid}/decline", headers=headers_of(client, owner)
    )
    assert again.status_code == 404


def test_a_provider_withdraws_their_own_suggestion_only(client: TestClient, world: World) -> None:
    add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    other = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    sid = suggest(client, provider, "Pet sitting").json()["id"]
    url = f"{API}/freelancers/me/skill-suggestions/{sid}"
    assert client.delete(url, headers=headers_of(client, other)).status_code == 404
    assert client.delete(url, headers=headers_of(client, provider)).status_code == 204
    assert mine(client, provider) == []


def test_closing_the_account_drops_their_suggestions(
    client: TestClient, world: World, session: Session
) -> None:
    add_member(world, "owner")
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    suggest(client, provider, "Pet sitting")
    assert close(client, provider).status_code == 204  # type: ignore[attr-defined]
    session.expire_all()
    assert session.scalars(select(SkillSuggestion)).all() == []


def test_a_provider_offers_one_skill(client: TestClient, world: World, session: Session) -> None:
    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    plumbing = {"label_id": str(skill(session, "Plumbing").id), "level_label_id": None}
    cleaning = {"label_id": str(skill(session, "Cleaning").id), "level_label_id": None}
    assert put_labels(client, provider, plumbing).status_code == 200
    response = put_labels(client, provider, plumbing, cleaning)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "one_skill"


def test_someone_with_several_skills_from_before_keeps_them_until_they_change(
    client: TestClient, world: World, session: Session
) -> None:
    from app.models.labels import PersonLabel

    provider = add_member(world, "provider", pin_lat=25.2, pin_lng=55.27)
    plumbing, cleaning, driving = (skill(session, n) for n in ("Plumbing", "Cleaning", "Driving"))
    session.add_all(
        PersonLabel(person_id=provider.person.id, label_id=s.id) for s in (plumbing, cleaning)
    )
    session.commit()
    both = [{"label_id": str(s.id), "level_label_id": None} for s in (plumbing, cleaning)]
    assert put_labels(client, provider, *both).status_code == 200
    swapped = [both[0], {"label_id": str(driving.id), "level_label_id": None}]
    assert put_labels(client, provider, *swapped).json()["error"]["code"] == "one_skill"
    assert put_labels(client, provider, both[0]).status_code == 200
