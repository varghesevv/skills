"""An ADMIN or the OWNER can narrow the leader's lists to one home group: the Leader tab shows
only the group they lead, the Admin tab every group (verification.md, "Home group leaders")."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import HomeGroup
from tests.api_helpers import API
from tests.test_admission import headers_of, leader, owner_member
from tests.test_person_auth import add_member
from tests.trust_helpers import World

pytestmark = pytest.mark.db


@pytest.fixture
def world(session: Session) -> World:
    return World(session)


@pytest.mark.parametrize("path", ["applicants", "revoked", "flagged"])
def test_one_group_or_every_group(client: TestClient, world: World, path: str) -> None:
    _, other = leader(world)
    owner = owner_member(world)
    mine = world.group
    status, extra = {
        "applicants": ("pending", {}),
        "revoked": ("revoked", {}),
        "flagged": ("searcher", {"flagged_for_recheck": True}),
    }[path]

    def person(group: HomeGroup, name: str) -> None:
        if status == "revoked":
            add_member(world, status, group=None, last_home_group_id=group.id, full_name=name)
        else:
            add_member(world, status, group=group, full_name=name, **extra)

    person(mine, "In Mine")
    person(other, "In Other")
    headers = headers_of(client, owner)

    def names(query: str) -> set[str]:
        response = client.get(f"{API}/verifier/{path}?limit=50&offset=0{query}", headers=headers)
        assert response.status_code == 200, response.text
        return {row["full_name"] for row in response.json()["items"]}

    assert {"In Mine", "In Other"} <= names("")
    assert names(f"&home_group_id={mine.id}") >= {"In Mine"}
    assert "In Other" not in names(f"&home_group_id={mine.id}")
