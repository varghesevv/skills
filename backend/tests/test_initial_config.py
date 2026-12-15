"""The initial config read when the API starts, and setting Skills up from it (story S100).

stories/s100-initial-config.md, docs/verification.md "Creating a church". The file holds only the
structure: the church, its home groups, the OWNER (its ADMIN) and each group's leader, with
placeholder details, and the default wording of the verification conditions. No passwords. On an
empty database the structure is created with a one-time setup code; on the setup page the OWNER
enters the real details and their password; each leader sets theirs through a link.
"""

import copy
import json
import secrets
from collections.abc import Callable
from contextlib import nullcontext
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import UNUSABLE_HASH
from app.models import (
    Church,
    HomeGroup,
    HomeOffer,
    InitialSetup,
    Person,
    StatusChange,
    VerificationCondition,
)
from app.services import app_config, initial_config
from app.services.initial_config import (
    InitialConfigError,
    apply_or_check,
    normalise_code,
    parse,
    plan,
)
from tests.api_helpers import API
from tests.test_endpoint_matrix import code_of
from tests.trust_helpers import World, check_rules

BACKEND_DIR = Path(__file__).resolve().parents[1]
OWNER_PASSWORD = secrets.token_urlsafe(16)
CONDITIONS = ["Attends a home group", "Is known to the leader", "Agrees with the constitution"]
PROVIDER_CONDITIONS = ["Has a credible testimony"]


def config_data() -> dict[str, Any]:
    """The OWNER leads Riverside; Hal leads Harbour."""
    return {
        "owner": {"email": "Owner@Example.com"},
        "searcher-conditions": list(CONDITIONS),
        "provider-conditions": list(PROVIDER_CONDITIONS),
        "currency": "AED",
        "organisation": {
            "name": "Fellowship Example",
            "admin": {
                "name": "Olive Owner",
                "email": "owner@example.com",
                "mobile": "+971500000001",
            },
            "homegroups": [
                {
                    "name": "Riverside",
                    "location": "https://www.google.com/maps/@25.27,55.31,15z",
                    "area": "Deira",
                    "capacity": 12,
                    "verifier": {
                        "name": "Olive Owner",
                        "email": "owner@example.com",
                        "mobile": "+971500000001",
                    },
                },
                {
                    "name": "Harbour",
                    "location": "Port Rashid, Dubai",
                    "area": "Port Rashid",
                    "meeting": {"day": "sunday", "starts": "18:00", "ends": "20:00"},
                    "capacity": 20,
                    "verifier": {
                        "name": "Hal Leader",
                        "email": "hal@example.com",
                        "mobile": "+971 50 000 0002",
                    },
                },
            ],
        },
    }


def _edit(change: Callable[[dict[str, Any]], None]) -> dict[str, Any]:
    data = copy.deepcopy(config_data())
    change(data)
    return data


def problems(data: dict[str, Any]) -> str:
    with pytest.raises(InitialConfigError) as caught:
        plan(parse(json.dumps(data)))
    message = str(caught.value)
    assert "@" not in message  # messages are logged: never an email address
    return message


# --- the file and its schema (no database) -------------------------------------------------------


def test_schema_json_is_up_to_date() -> None:
    assert initial_config._main(["--check-schema"]) == 0, "run --write-schema"


def test_the_schema_describes_the_file() -> None:
    schema = json.loads((BACKEND_DIR / "schema.json").read_text())
    assert set(schema["required"]) == {"owner", "searcher-conditions", "currency", "organisation"}
    assert schema["additionalProperties"] is False
    # Searchers and providers join through the app, with their vouches: not in the file.
    assert set(schema["$defs"]["OrganisationEntry"]["properties"]) == {
        "name",
        "admin",
        "homegroups",
    }
    # No passwords anywhere: the file is structure only.
    assert '"password"' not in json.dumps(schema)  # no property of that name


def test_the_example_file_is_valid() -> None:
    planned = plan(parse((BACKEND_DIR / "initial.example.json").read_text()))
    assert sorted(p.status for p in planned.people) == ["owner", "searcher", "verifier"]
    assert planned.hosts == {"Deira": "host@example.com"}
    assert (len(planned.conditions), len(planned.provider_conditions)) == (2, 2)


def test_who_is_who() -> None:
    planned = plan(parse(json.dumps(config_data())))
    people = {p.email: p for p in planned.people}
    assert set(people) == {"owner@example.com", "hal@example.com"}
    owner, hal = people["owner@example.com"], people["hal@example.com"]
    assert (owner.status, owner.group) == ("owner", "Riverside")
    assert (hal.status, hal.group, hal.mobile) == ("verifier", "Harbour", "+971500000002")
    assert planned.groups == {"Riverside": True, "Harbour": False}
    assert planned.conditions == CONDITIONS
    assert planned.provider_conditions == PROVIDER_CONDITIONS


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("{not json", "not valid JSON"),
        (json.dumps({"owner": {"email": "a@example.com"}}), "organisation: Field required"),
        (
            json.dumps(_edit(lambda d: d.update({"searcher-conditions": []}))),
            "searcher-conditions",
        ),
        (
            json.dumps(_edit(lambda d: d["owner"].update(password="x" * 12))),
            "owner.password: Extra inputs",
        ),
        (
            json.dumps(_edit(lambda d: d.update(organisations=[]))),
            "organisations: Extra inputs",
        ),
    ],
)
def test_a_file_that_is_not_valid_is_refused(raw: str, expected: str) -> None:
    with pytest.raises(InitialConfigError, match=expected):
        parse(raw)


def test_searchers_and_providers_are_not_allowed() -> None:
    data = _edit(lambda d: d["organisation"].update(searchers=[], providers=[]))
    with pytest.raises(InitialConfigError, match="searchers: Extra inputs"):
        parse(json.dumps(data))


@pytest.mark.parametrize(
    ("change", "expected"),
    [
        (lambda d: d["owner"].update(email="other@example.com"), "the OWNER is the ADMIN"),
        (
            lambda d: d["organisation"]["homegroups"][1].update(name="RIVERSIDE"),
            "two home groups have this name",
        ),
        (
            lambda d: d["organisation"]["homegroups"][1]["verifier"].update(
                email="owner@example.com", name="Olive Owner", mobile="+971500000001"
            ),
            "lead only one home group",
        ),
        (
            lambda d: d["organisation"]["homegroups"][0]["verifier"].update(name="Olive Other"),
            "different names or mobiles",
        ),
        (
            lambda d: d["organisation"]["homegroups"][1]["verifier"].update(mobile="+971500000001"),
            "mobile number is also given",
        ),
        (lambda d: d["organisation"]["admin"].update(homegroup="Nowhere"), "no such home group"),
        (
            lambda d: d["organisation"]["admin"].update(homegroup="Harbour"),
            "leads another home group",
        ),
        (
            lambda d: d["organisation"]["homegroups"][0].update(
                verifier={"name": "Rae Leader", "email": "rae@example.com", "mobile": "+97150009"}
            ),
            "say which home group the ADMIN belongs to",
        ),
        (
            lambda d: d.update({"provider-conditions": ["Same", CONDITIONS[0].upper()]}),
            "the same condition is given twice",
        ),
    ],
)
def test_the_rules_of_the_trust_model_are_checked(
    change: Callable[[dict[str, Any]], None], expected: str
) -> None:
    assert expected in problems(_edit(change))


def test_an_admin_who_leads_no_group_names_theirs() -> None:
    def change(d: dict[str, Any]) -> None:
        d["organisation"]["homegroups"][0]["verifier"] = {
            "name": "Rae Leader",
            "email": "rae@example.com",
            "mobile": "+971500000009",
        }
        d["organisation"]["admin"]["homegroup"] = "harbour"

    planned = plan(parse(json.dumps(_edit(change))))
    assert planned.owner.group == "Harbour"
    assert planned.groups == {"Riverside": False, "Harbour": False}


def test_setup_codes_are_easy_to_type() -> None:
    code = initial_config.new_setup_code()
    assert len(code) == 14 and code.count("-") == 2
    assert normalise_code(code.lower().replace("-", " ")) == code


# --- applying it to the database ------------------------------------------------------------------


@pytest.fixture
def empty(session: Session) -> Session:
    """These tests need a database without an OWNER; the test database may hold seed rows."""
    assert session.scalar(select(Person.id).where(Person.status == "owner")) is None
    return session


def applied(session: Session, data: dict[str, Any] | None = None) -> tuple[str, dict[str, Person]]:
    result = apply_or_check(session, parse(json.dumps(data or config_data())))
    assert result.outcome == "applied" and result.code is not None
    check_rules(session)  # the rules that hold at commit hold now
    people = session.scalars(select(Person).where(Person.email.like("%@example.com"))).all()
    return result.code, {str(p.email): p for p in people}


@pytest.mark.db
def test_an_empty_database_gets_the_structure_and_a_setup_code(empty: Session) -> None:
    code, people = applied(empty)
    owner, hal = people["owner@example.com"], people["hal@example.com"]
    assert (owner.status, hal.status) == ("owner", "verifier")
    church = empty.get(Church, owner.church_id)
    assert church is not None and (church.name, church.admin_id) == ("Fellowship Example", owner.id)
    riverside = empty.get(HomeGroup, owner.home_group_id)
    harbour = empty.get(HomeGroup, hal.home_group_id)
    assert riverside is not None and (riverside.name, riverside.leader_id) == (
        "Riverside",
        owner.id,
    )
    assert harbour is not None and (harbour.name, harbour.leader_id) == ("Harbour", hal.id)
    assert (riverside.location, harbour.location) == (
        "https://www.google.com/maps/@25.27,55.31,15z",
        "Port Rashid, Dubai",
    )

    for person in (owner, hal):
        assert person.password_hash == UNUSABLE_HASH  # nobody can sign in before setup
        assert person.status_set_by_id is None  # set by the operators, not by a person
        history = empty.scalars(
            select(StatusChange).where(StatusChange.person_id == person.id)
        ).all()
        assert [(h.from_status, h.to_status, h.kind, h.changed_by_id) for h in history] == [
            (None, person.status, "operator", None)
        ]

    stored = empty.execute(
        select(VerificationCondition.applies_to, VerificationCondition.wording).order_by(
            VerificationCondition.applies_to.desc(), VerificationCondition.position
        )
    ).all()
    assert [tuple(row) for row in stored] == [
        *(("searcher", w) for w in CONDITIONS),
        *(("provider", w) for w in PROVIDER_CONDITIONS),
    ]
    setup = empty.get(InitialSetup, 1)
    assert setup is not None and setup.completed_at is None
    assert setup.code_hash is not None and code not in setup.code_hash  # only a hash is kept


@pytest.mark.db
def test_later_starts_compare_only_the_structure(empty: Session) -> None:
    _, people = applied(empty)
    config = parse(json.dumps(config_data()))
    # While setup is open, each start replaces the code.
    again = apply_or_check(empty, config)
    assert again.outcome == "awaiting_setup" and again.code is not None
    setup = empty.get(InitialSetup, 1)
    assert setup is not None
    setup.code_hash, setup.completed_at = None, setup.created_at
    # People's details are never compared: they live only in the database.
    people["hal@example.com"].full_name = "Hal Renamed"
    people["hal@example.com"].email = "hal.real@example.org"
    people["owner@example.com"].email = "olive.real@example.org"
    empty.flush()
    assert apply_or_check(empty, config).outcome == "matches"


@pytest.mark.db
def test_a_database_whose_structure_differs_does_not_start(empty: Session) -> None:
    _, people = applied(empty)
    harbour = empty.get(HomeGroup, people["hal@example.com"].home_group_id)
    assert harbour is not None
    harbour.name = "Renamed"
    empty.flush()

    def owner_leads_none(d: dict[str, Any]) -> None:
        d["organisation"]["homegroups"][0]["verifier"] = {
            "name": "Rae Leader",
            "email": "rae@example.com",
            "mobile": "+971500000009",
        }
        d["organisation"]["admin"]["homegroup"] = "Riverside"

    with pytest.raises(InitialConfigError) as caught:
        apply_or_check(empty, parse(json.dumps(_edit(owner_leads_none))))
    message = str(caught.value)
    assert "has no open home group 'Harbour'" in message
    assert "'Riverside' is led by the OWNER" in message
    assert "Update the file (or remove it)" in message
    assert "@" not in message

    other_church = _edit(lambda d: d["organisation"].update(name="Hope Example"))
    with pytest.raises(InitialConfigError, match="no open church named 'Hope Example'"):
        apply_or_check(empty, parse(json.dumps(other_church)))


@pytest.mark.db
def test_a_database_set_up_without_the_file_does_not_match_it(empty: Session) -> None:
    World(empty)
    with pytest.raises(InitialConfigError, match="no open church named 'Fellowship Example'"):
        apply_or_check(empty, parse(json.dumps(config_data())))


# --- at start-up ----------------------------------------------------------------------------------


def _settings(path: str) -> Any:
    return get_settings().model_copy(update={"initial_config_path": path})


def test_no_file_configured_or_found_means_no_initial_config(tmp_path: Path) -> None:
    def no_database() -> Session:
        raise AssertionError("the database is not needed")

    assert initial_config.run_at_startup(_settings(""), no_database) == "no_file"
    missing = str(tmp_path / "initial.json")
    assert initial_config.run_at_startup(_settings(missing), no_database) == "no_file"


def test_a_file_that_is_not_valid_stops_the_start_up(tmp_path: Path) -> None:
    path = tmp_path / "initial.json"
    path.write_text('{"owner": {}}')
    with pytest.raises(InitialConfigError):
        initial_config.run_at_startup(_settings(str(path)), lambda: None)  # type: ignore[arg-type, return-value]


def logged_codes(caplog: pytest.LogCaptureFixture) -> list[str]:
    return [
        r.reset_link
        for r in caplog.records
        if r.name == initial_config.__name__ and hasattr(r, "reset_link")
    ]  # type: ignore[attr-defined]


@pytest.mark.db
def test_start_up_creates_the_structure_and_logs_a_new_code_until_setup(
    empty: Session, tmp_path: Path, caplog: pytest.LogCaptureFixture
) -> None:
    caplog.set_level("INFO", logger=initial_config.__name__)
    path = tmp_path / "initial.json"
    path.write_text(json.dumps(config_data()))
    factory = lambda: nullcontext(empty)  # noqa: E731
    settings = _settings(str(path))
    assert initial_config.run_at_startup(settings, factory) == "applied"  # type: ignore[arg-type]
    check_rules(empty)
    assert initial_config.run_at_startup(settings, factory) == "awaiting_setup"  # type: ignore[arg-type]
    first, second = logged_codes(caplog)
    assert first != second
    assert "/setup" in caplog.text and second in caplog.text


@pytest.mark.db
def test_the_home_page_words_come_from_the_file(
    empty: Session, tmp_path: Path, client: TestClient
) -> None:
    data = config_data()
    data["homepage"] = {"title": "Find skilled people", "blurb": "{Freelancers} and more."}
    path = tmp_path / "initial.json"
    path.write_text(json.dumps(data))
    factory = lambda: nullcontext(empty)  # noqa: E731
    try:
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert client.get("/api/v1/app/config").json()["homepage"] == data["homepage"]
        data.pop("homepage")
        path.write_text(json.dumps(data))
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert client.get("/api/v1/app/config").json()["homepage"] is None
    finally:
        app_config.set_homepage(None)


@pytest.mark.db
def test_the_purpose_on_join_comes_from_the_file(
    empty: Session, tmp_path: Path, client: TestClient
) -> None:
    data = config_data()
    data["purpose"] = "  A trusted network for skilled Christian professionals "
    path = tmp_path / "initial.json"
    path.write_text(json.dumps(data))
    factory = lambda: nullcontext(empty)  # noqa: E731
    try:
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert (
            client.get("/api/v1/app/config").json()["purpose"]
            == "A trusted network for skilled Christian professionals"
        )
        data.pop("purpose")
        path.write_text(json.dumps(data))
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert client.get("/api/v1/app/config").json()["purpose"] is None
        data["purpose"] = " "
        path.write_text(json.dumps(data))
        with pytest.raises(initial_config.InitialConfigError, match="purpose"):
            initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
    finally:
        app_config.set_purpose(None)


@pytest.mark.db
def test_the_mission_statement_comes_from_the_file(
    empty: Session, tmp_path: Path, client: TestClient
) -> None:
    data = config_data()
    data["mission-statement"] = " Skills is a trusted network of the {homegroups}. "
    path = tmp_path / "initial.json"
    path.write_text(json.dumps(data))
    factory = lambda: nullcontext(empty)  # noqa: E731
    try:
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert (
            client.get("/api/v1/app/config").json()["mission_statement"]
            == "Skills is a trusted network of the {homegroups}."
        )
        data.pop("mission-statement")
        path.write_text(json.dumps(data))
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert client.get("/api/v1/app/config").json()["mission_statement"] is None
        data["mission-statement"] = " "
        path.write_text(json.dumps(data))
        with pytest.raises(initial_config.InitialConfigError, match="mission-statement"):
            initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
    finally:
        app_config.set_mission_statement(None)


@pytest.mark.db
def test_the_currency_comes_from_the_file(
    empty: Session, tmp_path: Path, client: TestClient
) -> None:
    data = config_data()
    data["currency"] = "INR"
    path = tmp_path / "initial.json"
    path.write_text(json.dumps(data))
    factory = lambda: nullcontext(empty)  # noqa: E731
    try:
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        assert client.get("/api/v1/app/config").json()["currency"] == "INR"
    finally:
        app_config.set_currency(None)
    assert client.get("/api/v1/app/config").json()["currency"] == "AED"
    for wrong in ("aed", "AEDX", None):
        bad = config_data()
        bad.pop("currency") if wrong is None else bad.update({"currency": wrong})
        with pytest.raises(initial_config.InitialConfigError):
            initial_config.parse(json.dumps(bad))


@pytest.mark.db
def test_labels_in_the_file_replace_the_words(
    empty: Session, tmp_path: Path, client: TestClient
) -> None:
    data = config_data()
    data["labels"] = {"organisation": {"one": "Church", "many": "Churches"}}
    path = tmp_path / "initial.json"
    path.write_text(json.dumps(data))
    factory = lambda: nullcontext(empty)  # noqa: E731
    try:
        initial_config.run_at_startup(_settings(str(path)), factory)  # type: ignore[arg-type]
        terms = client.get("/api/v1/app/config").json()["terminology"]["terms"]
        assert terms["organisation"] == "Church"
        assert terms["organisations"] == "Churches"
        assert terms["badge_organisation"] == "Church"
        assert terms["homegroup"] == "Home group"  # not named: the profile's word
    finally:
        app_config.set_labels({})


def test_a_label_needs_both_words() -> None:
    data = config_data()
    data["labels"] = {"organisation": {"one": "Church"}}
    assert "many" in problems(data)
    data["labels"] = {"church": {"one": "Church", "many": "Churches"}}
    assert "church" in problems(data)


def test_the_file_is_kept_out_of_git_and_out_of_the_image() -> None:
    repo = BACKEND_DIR.parent
    assert "initial.json" in (repo / ".gitignore").read_text().splitlines()
    assert "initial.json" in (BACKEND_DIR / ".dockerignore").read_text().splitlines()


# --- the setup page -------------------------------------------------------------------------------


def lookup(client: TestClient, code: str) -> Any:
    return client.post(f"{API}/setup/lookup", json={"code": code})


def setup_body(code: str, view: dict[str, Any], **changes: Any) -> dict[str, Any]:
    others = [p for p in view["people"] if p["role"] != "owner"]
    body = {
        "code": code,
        "owner": {
            "name": "Will Owner",
            "email": "will@example.org",
            "mobile_number": "+447700900001",
            "password": OWNER_PASSWORD,
        },
        "people": [
            {
                "id": p["id"],
                "name": f"Real {p['name']}",
                "email": f"real{i}@example.org",
                "mobile_number": f"+44770090010{i}",
            }
            for i, p in enumerate(others)
        ],
        "searcher_conditions": [*view["searcher_conditions"][:2], "Adheres to the constitution"],
        "provider_conditions": view["provider_conditions"],
    }
    body.update(changes)
    return body


@pytest.mark.db
def test_a_wrong_code_shows_nothing(client: TestClient, empty: Session) -> None:
    applied(empty)
    response = lookup(client, "AAAA-BBBB-CCCC")
    assert (response.status_code, code_of(response)) == (400, "invalid_setup_code")


@pytest.mark.db
def test_the_setup_page_shows_the_structure(client: TestClient, empty: Session) -> None:
    code, _ = applied(empty)
    response = lookup(client, code.lower().replace("-", ""))  # typed loosely
    assert response.status_code == 200, response.text
    view = response.json()
    assert view["church"] == "Fellowship Example"
    assert view["searcher_conditions"] == CONDITIONS
    assert view["provider_conditions"] == PROVIDER_CONDITIONS
    owner, hal = view["people"]
    assert (owner["role"], owner["leads"], owner["email"]) == (
        "owner",
        "Riverside",
        "owner@example.com",
    )
    assert (hal["role"], hal["leads"], hal["home_group"]) == ("verifier", "Harbour", "Harbour")


@pytest.mark.db
def test_setup_saves_everything_and_ends_the_code(
    client: TestClient, empty: Session, caplog: pytest.LogCaptureFixture
) -> None:
    code, people = applied(empty)
    hal = people["hal@example.com"]
    view = lookup(client, code).json()
    # Before setup, nobody can sign in.
    before = client.post(
        f"{API}/auth/login", json={"email": "owner@example.com", "password": OWNER_PASSWORD}
    )
    assert before.status_code == 401

    caplog.set_level("INFO", logger="app.services.setup")
    body = setup_body(code, view)
    response = client.post(f"{API}/setup/complete", json=body)
    assert response.status_code == 204, response.text

    # The OWNER signs in with their own details.
    login = client.post(
        f"{API}/auth/login", json={"email": "will@example.org", "password": OWNER_PASSWORD}
    )
    assert login.status_code == 200
    me = client.get(
        f"{API}/me", headers={"Authorization": f"Bearer {login.json()['access_token']}"}
    )
    assert (me.json()["full_name"], me.json()["status"]) == ("Will Owner", "owner")

    empty.refresh(hal)
    assert (hal.full_name, hal.email, hal.mobile_number) == (
        "Real Hal Leader",
        "real0@example.org",
        "+447700900100",
    )
    assert hal.password_hash == UNUSABLE_HASH
    stored = empty.execute(
        select(VerificationCondition.applies_to, VerificationCondition.wording).order_by(
            VerificationCondition.applies_to.desc(), VerificationCondition.position
        )
    ).all()
    assert [tuple(row) for row in stored] == [
        *(("searcher", w) for w in body["searcher_conditions"]),
        *(("provider", w) for w in body["provider_conditions"]),
    ]

    # The code stops working; the setup page shows nothing any more.
    assert lookup(client, code).status_code == 400
    assert client.post(f"{API}/setup/complete", json=body).status_code == 400

    # Hal chooses his own password through his link.
    link = next(r for r in caplog.records if hasattr(r, "reset_link")).reset_link  # type: ignore[attr-defined]
    assert "/set-password?token=" in link
    new_password = secrets.token_urlsafe(16)
    reset = client.post(
        f"{API}/auth/reset-password",
        json={"token": link.split("token=")[1], "new_password": new_password},
    )
    assert reset.status_code == 204
    assert (
        client.post(
            f"{API}/auth/login", json={"email": "real0@example.org", "password": new_password}
        ).status_code
        == 200
    )


@pytest.mark.db
def test_setup_needs_everyone_once_with_their_own_details(
    client: TestClient, empty: Session
) -> None:
    code, _ = applied(empty)
    view = lookup(client, code).json()
    url = f"{API}/setup/complete"

    missing = client.post(url, json=setup_body(code, view, people=[]))
    assert (missing.status_code, code_of(missing)) == (422, "validation_error")
    body = setup_body(code, view)
    body["people"][0]["email"] = body["owner"]["email"]
    shared = client.post(url, json=body)
    assert (shared.status_code, code_of(shared)) == (409, "account_exists")
    no_conditions = client.post(url, json=setup_body(code, view, searcher_conditions=[]))
    assert no_conditions.status_code == 422
    short = setup_body(code, view)
    short["owner"]["password"] = "short"
    assert client.post(url, json=short).status_code == 422
    # Nothing was saved: the code still works.
    assert lookup(client, code).status_code == 200


def test_a_home_group_needs_a_location() -> None:
    data = config_data()
    del data["organisation"]["homegroups"][0]["location"]
    with pytest.raises(InitialConfigError):
        parse(json.dumps(data))
    data["organisation"]["homegroups"][0]["location"] = "   "
    with pytest.raises(InitialConfigError):
        parse(json.dumps(data))


@pytest.mark.db
def test_a_later_start_fills_a_missing_location_but_keeps_one_set_in_the_app(
    empty: Session,
) -> None:
    _, people = applied(empty)
    setup = empty.get(InitialSetup, 1)
    assert setup is not None
    setup.code_hash, setup.completed_at = None, setup.created_at
    riverside = empty.get(HomeGroup, people["owner@example.com"].home_group_id)
    harbour = empty.get(HomeGroup, people["hal@example.com"].home_group_id)
    assert riverside is not None and harbour is not None
    riverside.location = None
    harbour.location = "Changed in the app"
    empty.commit()
    assert apply_or_check(empty, parse(json.dumps(config_data()))).outcome == "matches"
    empty.refresh(riverside)
    empty.refresh(harbour)
    assert riverside.location == "https://www.google.com/maps/@25.27,55.31,15z"
    assert harbour.location == "Changed in the app"


@pytest.mark.db
def test_the_meeting_is_optional_and_a_later_start_fills_the_area_and_meeting(
    empty: Session,
) -> None:
    _, people = applied(empty)
    riverside = empty.get(HomeGroup, people["owner@example.com"].home_group_id)
    harbour = empty.get(HomeGroup, people["hal@example.com"].home_group_id)
    assert riverside is not None and harbour is not None
    assert (riverside.area, harbour.area) == ("Deira", "Port Rashid")
    assert (riverside.meeting_day, harbour.meeting_day) == (None, "sunday")
    assert str(harbour.meeting_starts) == "18:00:00"
    setup = empty.get(InitialSetup, 1)
    assert setup is not None
    setup.code_hash, setup.completed_at = None, setup.created_at
    harbour.area = None
    harbour.meeting_day = harbour.meeting_starts = harbour.meeting_ends = None
    empty.commit()
    assert apply_or_check(empty, parse(json.dumps(config_data()))).outcome == "matches"
    empty.refresh(harbour)
    assert harbour.area == "Port Rashid"
    assert (harbour.meeting_day, str(harbour.meeting_ends)) == ("sunday", "20:00:00")


@pytest.mark.db
def test_every_group_the_file_creates_needs_an_area(empty: Session) -> None:
    data = _edit(lambda d: d["organisation"]["homegroups"][0].pop("area"))
    with pytest.raises(InitialConfigError, match="every home group needs an area"):
        apply_or_check(empty, parse(json.dumps(data)))
    assert empty.scalar(select(func.count()).select_from(HomeGroup)) == 0


@pytest.mark.db
def test_a_later_start_does_not_need_an_area_for_a_group_already_there(empty: Session) -> None:
    applied(empty)
    setup = empty.get(InitialSetup, 1)
    assert setup is not None
    setup.code_hash, setup.completed_at = None, setup.created_at
    empty.commit()
    data = _edit(lambda d: d["organisation"]["homegroups"][0].pop("area"))
    assert apply_or_check(empty, parse(json.dumps(data))).outcome == "matches"


def test_a_home_group_needs_a_capacity_of_1_to_1000() -> None:
    data = config_data()
    del data["organisation"]["homegroups"][0]["capacity"]
    with pytest.raises(InitialConfigError):
        parse(json.dumps(data))
    for wrong in (0, 1001, "a dozen"):
        data["organisation"]["homegroups"][0]["capacity"] = wrong
        with pytest.raises(InitialConfigError):
            parse(json.dumps(data))


@pytest.mark.db
def test_the_groups_get_their_capacity(empty: Session) -> None:
    _, people = applied(empty)
    riverside = empty.get(HomeGroup, people["owner@example.com"].home_group_id)
    harbour = empty.get(HomeGroup, people["hal@example.com"].home_group_id)
    assert riverside is not None and harbour is not None
    assert (riverside.capacity, harbour.capacity) == (12, 20)


@pytest.mark.db
def test_a_later_start_fills_a_missing_capacity_but_keeps_one_set_in_the_app(
    empty: Session,
) -> None:
    _, people = applied(empty)
    setup = empty.get(InitialSetup, 1)
    assert setup is not None
    setup.code_hash, setup.completed_at = None, setup.created_at
    riverside = empty.get(HomeGroup, people["owner@example.com"].home_group_id)
    harbour = empty.get(HomeGroup, people["hal@example.com"].home_group_id)
    assert riverside is not None and harbour is not None
    riverside.capacity = None
    harbour.capacity = 8
    empty.commit()
    assert apply_or_check(empty, parse(json.dumps(config_data()))).outcome == "matches"
    empty.refresh(riverside)
    empty.refresh(harbour)
    assert (riverside.capacity, harbour.capacity) == (12, 8)


# --- a group's host (decision D-57) --------------------------------------------------------------


def _with_host(data: dict[str, Any], host: dict[str, str] | None = None) -> None:
    data["organisation"]["homegroups"][1]["host"] = host or {
        "name": "Hana Host",
        "email": "hana@example.com",
        "mobile": "+971500000003",
    }


def test_a_group_may_name_its_host_a_searcher_of_it() -> None:
    planned = plan(parse(json.dumps(_edit(_with_host))))
    hana = next(p for p in planned.people if p.email == "hana@example.com")
    assert (hana.status, hana.group) == ("searcher", "Harbour")
    assert planned.hosts == {"Harbour": "hana@example.com"}


@pytest.mark.db
def test_a_host_may_be_a_christian_searcher(empty: Session) -> None:
    """`christian` makes the host a searcher marked Christian (D-67); it is false when left
    out."""
    host = {
        "name": "Hana Host",
        "email": "hana@example.com",
        "mobile": "+971500000003",
        "christian": True,
    }
    _, people = applied(empty, _edit(lambda d: _with_host(d, host)))
    hana = people["hana@example.com"]
    assert (hana.status, hana.christian) == ("searcher", True)
    assert people["hal@example.com"].christian  # a leader meets them by status


@pytest.mark.parametrize(
    "host",
    [
        {"name": "Hal Leader", "email": "hal@example.com", "mobile": "+971 50 000 0002"},
        {"name": "Olive Owner", "email": "owner@example.com", "mobile": "+971500000001"},
    ],
)
def test_a_host_is_never_a_leader_or_the_admin(host: dict[str, str]) -> None:
    assert "never a leader or the ADMIN" in problems(_edit(lambda d: _with_host(d, host)))


def test_a_group_with_a_host_needs_its_meeting() -> None:
    def change(data: dict[str, Any]) -> None:
        _with_host(data)
        del data["organisation"]["homegroups"][1]["meeting"]

    assert "a group with a host needs its meeting" in problems(_edit(change))


@pytest.mark.db
def test_the_host_hosts_their_group_from_the_start(
    client: TestClient, empty: Session, caplog: pytest.LogCaptureFixture
) -> None:
    code, people = applied(empty, _edit(_with_host))
    hana, hal = people["hana@example.com"], people["hal@example.com"]
    harbour = empty.get_one(HomeGroup, hal.home_group_id)
    assert (hana.status, hana.host_status, hana.home_group_id) == ("searcher", "host", harbour.id)
    assert harbour.host_id == hana.id
    home = empty.scalars(select(HomeOffer).where(HomeOffer.host_id == hana.id)).one()
    assert (home.group_id, home.capacity, home.area) == (harbour.id, 20, "Port Rashid")

    view = lookup(client, code).json()
    roles = {p["email"]: (p["role"], p["home_group"]) for p in view["people"]}
    assert roles["hana@example.com"] == ("host", "Harbour")

    caplog.set_level("INFO", logger="app.services.setup")
    response = client.post(f"{API}/setup/complete", json=setup_body(code, view))
    assert response.status_code == 204, response.text
    links = [r for r in caplog.records if hasattr(r, "reset_link")]
    assert len(links) == 2  # Hal and Hana each choose their own password


@pytest.mark.db
def test_a_group_may_give_its_pin_and_a_later_start_fills_a_missing_one(empty: Session) -> None:
    pin = {"lat": 25.2711, "lng": 55.3075}
    data = _edit(lambda d: d["organisation"]["homegroups"][0].__setitem__("pin", pin))
    apply_or_check(empty, parse(json.dumps(data)))
    group = empty.scalar(select(HomeGroup).where(HomeGroup.name == "Riverside"))
    assert group is not None and (group.pin_lat, group.pin_lng) == (25.2711, 55.3075)
    setup = empty.get(InitialSetup, 1)
    assert setup is not None
    setup.code_hash, setup.completed_at = None, setup.created_at
    group.pin_lat = group.pin_lng = None
    empty.commit()
    assert apply_or_check(empty, parse(json.dumps(data))).outcome == "matches"
    empty.refresh(group)
    assert (group.pin_lat, group.pin_lng) == (25.2711, 55.3075)
    with pytest.raises(InitialConfigError):
        parse(
            json.dumps(
                _edit(
                    lambda d: d["organisation"]["homegroups"][0].__setitem__(
                        "pin", {"lat": 95, "lng": 55}
                    )
                )
            )
        )
