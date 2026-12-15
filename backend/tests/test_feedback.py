"""Feedback about the site (D-65).

An admitted member sends a bug, a missing feature or an idea, with the page they were on. Only
the OWNER reads it, newest first, and marks it planned, done or won't do; the sender is told.
New feedback counts on the OWNER's to-do.
"""

import uuid
from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.feedback import Feedback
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


def send(client: TestClient, who: Member, **body: Any) -> Any:
    return client.post(
        f"{API}/me/feedback",
        json={"kind": "bug", "text": "The map stays blank", **body},
        headers=headers_of(client, who),
    )


def read(client: TestClient, owner: Member, query: str = "") -> dict[str, Any]:
    response = client.get(f"{API}/owner/feedback{query}", headers=headers_of(client, owner))
    assert response.status_code == 200, response.text
    body: dict[str, Any] = response.json()
    return body


def mark(client: TestClient, who: Member, fid: str, status: str) -> Any:
    return client.patch(
        f"{API}/owner/feedback/{fid}", json={"status": status}, headers=headers_of(client, who)
    )


def kinds(session: Session, who: Member) -> list[str]:
    return list(
        session.scalars(select(Notification.kind).where(Notification.person_id == who.person.id))
    )


def test_a_member_sends_feedback_and_the_owner_reads_it(
    client: TestClient, world: World, session: Session
) -> None:
    owner = add_member(world, "owner")
    searcher = add_member(world, "searcher")
    response = send(client, searcher, kind="missing", text="  Search by area  ", page="/member")
    assert response.status_code == 201, response.text
    assert (response.json()["text"], response.json()["status"]) == ("Search by area", "new")
    assert "feedback_sent" in kinds(session, owner)
    body = read(client, owner)
    assert body["total"] == 1
    [row] = body["items"]
    assert (row["kind"], row["page"], row["person"]["id"]) == (
        "missing",
        "/member",
        str(searcher.person.id),
    )
    mine = client.get(f"{API}/me/feedback", headers=headers_of(client, searcher)).json()
    assert [item["id"] for item in mine] == [row["id"]]


def test_an_applicant_cannot_send_and_the_text_is_checked(client: TestClient, world: World) -> None:
    add_member(world, "owner")
    applicant = add_member(world, "pending")
    member = add_member(world, "provider")
    assert send(client, applicant).status_code == 403
    assert send(client, member, text="no").status_code == 422
    assert send(client, member, text="x" * 2001).status_code == 422
    assert send(client, member, kind="praise").status_code == 422


def test_only_the_owner_reads_and_marks_feedback(client: TestClient, world: World) -> None:
    add_member(world, "owner")
    member = add_member(world, "provider")
    admin = add_member(world, "admin")
    fid = send(client, member).json()["id"]
    for who in (member, admin):
        assert (
            client.get(f"{API}/owner/feedback", headers=headers_of(client, who)).status_code == 403
        )
        assert mark(client, who, fid, "done").status_code == 403


def test_marking_feedback_tells_the_sender_and_clears_the_to_do(
    client: TestClient, world: World, session: Session
) -> None:
    owner = add_member(world, "owner")
    member = add_member(world, "provider")
    fid = send(client, member).json()["id"]
    to_do = client.get(f"{API}/me/to-do", headers=headers_of(client, owner)).json()
    assert to_do["owner"] == 1
    response = mark(client, owner, fid, "planned")
    assert (response.status_code, response.json()["status"]) == (200, "planned")
    assert mark(client, owner, fid, "planned").status_code == 200  # the same again tells nobody
    assert mark(client, owner, fid, "wont").status_code == 200
    assert [k for k in kinds(session, member) if k.startswith("feedback")] == [
        "feedback_planned",
        "feedback_wont",
    ]
    assert client.get(f"{API}/me/to-do", headers=headers_of(client, owner)).json()["owner"] == 0
    assert read(client, owner, "?status=new")["total"] == 0
    assert read(client, owner, "?status=wont")["total"] == 1
    assert mark(client, owner, "00000000-0000-0000-0000-000000000000", "done").status_code == 404


def test_feedback_is_newest_first_and_kept_when_the_sender_leaves(
    client: TestClient, world: World, session: Session
) -> None:
    owner = add_member(world, "owner")
    member = add_member(world, "searcher")
    first = send(client, member, text="First thing").json()["id"]
    send(client, member, text="Second thing")
    # The tests run in one transaction, where now() does not move: date the first one back.
    session.get_one(Feedback, uuid.UUID(first)).created_at -= timedelta(days=1)
    session.flush()
    assert close(client, member).status_code == 204  # type: ignore[attr-defined]
    items = read(client, owner)["items"]
    assert [item["text"] for item in items] == ["Second thing", "First thing"]
