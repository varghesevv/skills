"""The initial config: the structure of Skills, read from `initial.json` when the API starts.

Story S100 (stories/s100-initial-config.md, docs/verification.md "Creating a church"). The file
names the church ("organisation"), its home groups, and who holds which role: the OWNER (who is
the church's ADMIN), and each group's leader (VERIFIER). Names, emails and mobile numbers in it are
placeholders: the OWNER enters the real ones on the setup page. It also gives the default wording
of the verification conditions (`searcher-conditions`, and the extra `provider-conditions`), and
may give the home page's title and blurb (`homepage`), the line at the top of Join (`purpose`)
and the opening line of the Trust model (`mission-statement`), all served in GET /app/config.
It holds no passwords. Searchers and providers are never in it: they sign up and are admitted in
the app, with their vouches.

What happens at start-up (`run_at_startup`):

- no file configured, or no file at the path: nothing; the API starts as before;
- an empty database (no OWNER): the structure is created in one transaction, written to the
  history as operator changes, with the conditions and a **one-time setup code**, which is written
  to the log. Nobody has a password, so nobody can sign in until setup (app/services/setup.py);
- a database that has an OWNER: only the structure is compared (the church's name, its home
  groups, and which of them the OWNER leads), and the API refuses to start when they differ. While
  setup is not complete, each start writes a new setup code to the log (the old one stops working).

`backend/schema.json` is the JSON Schema of the file, generated from the models here:

    python -m app.services.initial_config --write-schema   # after changing the models
    python -m app.services.initial_config --check-schema   # the tests do this too
"""

import argparse
import json
import logging
import secrets
import sys
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError
from sqlalchemy import func, select, text
from sqlalchemy.exc import DataError, IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.security import UNUSABLE_HASH, hash_token
from app.models.church import Church, HomeGroup, Person
from app.models.setup import InitialSetup, VerificationCondition
from app.models.trust import StatusChange
from app.models.volunteers import HomeOffer
from app.schemas.app_config import Homepage
from app.schemas.auth import Email, Mobile, PersonName
from app.schemas.meeting import Meeting, set_meeting
from app.schemas.pin import Pin, set_pin
from app.services import app_config

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parents[2]
SCHEMA_FILE = BACKEND_DIR / "schema.json"
# One start-up at a time applies or checks the file (several API processes may start together).
_LOCK_KEY = "skills-initial-config"
# The setup code: easy to read out and type (no 0/O, 1/I/L), 3 groups of 4.
_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
MAX_CONDITIONS = 20
MAX_CONDITION_LENGTH = 500


class InitialConfigError(Exception):
    """The file cannot be used. The message is safe to log: no email address."""


# --- the file ------------------------------------------------------------------------------------

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Condition = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_CONDITION_LENGTH)
]
MobileNumber = Annotated[
    Mobile,
    Field(
        description="A placeholder: + then 7 to 15 digits; spaces and "
        "dashes are ignored. Unique in the file. The real number is entered at setup."
    ),
]


class _Entry(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class OwnerEntry(_Entry):
    """The OWNER, named by email. The OWNER is the church's ADMIN, so this is `organisation.admin`
    and their name and mobile number are there."""

    email: Annotated[Email, Field(description="Must be the email of organisation.admin.")]


class PersonEntry(_Entry):
    """A placeholder for a person: the OWNER enters their real details on the setup page."""

    name: PersonName
    email: Email
    mobile: MobileNumber


class HostEntry(PersonEntry):
    """A group's host: a SEARCHER of the group."""

    christian: Annotated[
        bool,
        Field(
            alias="christian",
            description="True when the host is a Christian: their leader has confirmed the "
            "provider conditions, such as a credible testimony, so they may vouch and lead "
            "(D-67). False when left out.",
        ),
    ] = False


class AdminEntry(PersonEntry):
    """The church's ADMIN, who is the OWNER."""

    homegroup: Annotated[
        Name | None,
        Field(
            description="The home group the ADMIN belongs to, when they do not lead one. "
            "Needed only when the organisation has more than one home group."
        ),
    ] = None


class HomeGroupEntry(_Entry):
    name: Name
    location: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=500),
        Field(
            description="Where the group meets: a Google Maps link (or an address). Only its "
            "members, its leader, the ADMIN and the OWNER see it. Set when the group is created; "
            "a group already in the database gets it if it has none."
        ),
    ]
    area: Annotated[
        str | None,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=120),
        Field(
            description='The area the group meets in, in a few words, such as "Al Barsha, '
            'near the Clock Tower". Public: anyone choosing a group sees it, unlike the location. '
            "Needed for every group the file creates; a group already in the database gets it if "
            "it has none. After that only its leader changes it, in the app."
        ),
    ] = None
    pin: Annotated[
        Pin | None,
        Field(
            description="Where the group meets on a map: its latitude and longitude in degrees "
            '(for example {"lat": 25.0805, "lng": 55.1403}). Seen by the same people as the '
            "location. Optional. Set when the group is created; a group already in the database "
            "gets it if it has none. After that only its leader changes it, in the app (D-59)."
        ),
    ] = None
    meeting: Annotated[
        Meeting | None,
        Field(
            description='When the group meets: the day of the week ("thursday") and when it '
            'starts and finishes, 24-hour clock ("19:30", "21:30"). Public: anyone choosing a '
            "group sees it. Optional. Set when the group is created; a group already in the "
            "database gets it if it has none. After that only its leader changes it, in the app."
        ),
    ] = None
    capacity: Annotated[
        int,
        Field(
            ge=1,
            le=1000,
            description="How many people the group holds (1 to 1000), its "
            'leader and applicants included (docs/verification.md, "Home group leaders", '
            "step 6). Set when the group is created; a group already in the database gets it if "
            "it has none. After that only its leader changes it, in the app.",
        ),
    ]
    verifier: Annotated[
        PersonEntry,
        Field(description="The group's leader. May be the organisation's ADMIN (same email)."),
    ]
    host: Annotated[
        HostEntry | None,
        Field(
            description="The member in whose home the group meets, if any (docs/verification.md, "
            '"Volunteers"). A SEARCHER of the group, never its leader or the ADMIN, and the host '
            "of no other group; the group then needs its meeting, the time their home is offered. "
            "Optional, and read only when the file creates the groups."
        ),
    ] = None


class OrganisationEntry(_Entry):
    """The church."""

    name: Name
    admin: AdminEntry
    homegroups: Annotated[list[HomeGroupEntry], Field(min_length=1)]


class HomepageEntry(_Entry):
    """The words at the top of the home page, before anyone logs in. Read at every start, so a
    change here shows after a restart. Term tokens such as {freelancers} may be used."""

    title: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    blurb: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


# The words initial.json may rename, each as a singular and plural pair (the badge follows the
# singular). Keys are those of the word profiles (app/core/terminology_profiles.json).
LABEL_KEYS = ("organisation", "homegroup", "workhost", "freelancer", "verifier", "admin", "owner")
Label = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)]


class LabelEntry(_Entry):
    """A word as the app shows it, for example `{"one": "Church", "many": "Churches"}`."""

    one: Annotated[Label, Field(description="The singular, as written at the start of a line.")]
    many: Annotated[Label, Field(description="The plural, as written at the start of a line.")]


class LabelsEntry(_Entry):
    """Display words that replace the installation's own, wherever the app shows them."""

    organisation: LabelEntry | None = None
    homegroup: LabelEntry | None = None
    workhost: LabelEntry | None = None
    freelancer: LabelEntry | None = None
    verifier: LabelEntry | None = None
    admin: LabelEntry | None = None
    owner: LabelEntry | None = None

    def terms(self) -> dict[str, str]:
        """The term keys these words set, as in the word profiles."""
        found: dict[str, str] = {}
        for key in LABEL_KEYS:
            entry: LabelEntry | None = getattr(self, key)
            if entry is None:
                continue
            found[key] = entry.one
            found[f"{key}s"] = entry.many
            if key in ("organisation", "workhost", "freelancer"):
                found[f"badge_{key}"] = entry.one
        return found


class InitialConfig(_Entry):
    """The structure of Skills: the church, its home groups, the OWNER (its ADMIN) and each
    group's leader, with placeholder details, and the default wording of the searcher and
    provider conditions. No passwords. Searchers and providers are not in the file: they join in
    the app."""

    model_config = ConfigDict(
        extra="forbid", frozen=True, title="Skills initial config (initial.json)"
    )

    schema_: Annotated[str | None, Field(alias="$schema")] = None
    owner: OwnerEntry
    searcher_conditions: Annotated[
        list[Condition],
        Field(
            alias="searcher-conditions",
            min_length=1,
            max_length=MAX_CONDITIONS,
            description="The default wording of the conditions a verifier ticks before admitting "
            "anyone (docs/verification.md, 'What verified means'). The OWNER confirms or edits "
            "it at setup; it is fixed after that.",
        ),
    ]
    provider_conditions: Annotated[
        list[Condition],
        Field(
            alias="provider-conditions",
            max_length=MAX_CONDITIONS,
            description="The extra conditions a verifier also ticks before admitting a provider, "
            "such as a credible testimony (D-66). Only the extra ones: a provider meets the "
            "searcher conditions too. Confirmed or edited at setup like the searcher conditions.",
        ),
    ] = []
    organisation: OrganisationEntry
    labels: Annotated[
        LabelsEntry | None,
        Field(
            description="Words shown instead of the installation's own, for example "
            '{"organisation": {"one": "Church", "many": "Churches"}}. Read at every start.'
        ),
    ] = None
    currency: Annotated[
        str,
        Field(
            pattern="^[A-Z]{3}$",
            description="The one currency of every price in Skills, as an ISO 4217 code in "
            'capitals, for example "AED". Providers give their hourly rate in it.',
        ),
    ]
    homepage: Annotated[
        HomepageEntry | None,
        Field(description="The home page's title and blurb. Left out: the apps' own words."),
    ] = None
    purpose: Annotated[
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
        | None,
        Field(
            description="One line on what Skills is for, shown at the top of Join, for example "
            '"A trusted network for skilled Christian professionals". Read at every start. '
            "Left out: the apps' own words. Term tokens such as {homegroups} may be used."
        ),
    ] = None
    mission_statement: Annotated[
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
        | None,
        Field(
            alias="mission-statement",
            description="What Skills is for, the opening line of the Trust model, for example "
            '"Skills is a trusted network where Christians provide professional skills to people '
            'from their churches who are seeking them." Read at every start. Left out: the '
            "apps' own words. Term tokens such as {homegroups} may be used.",
        ),
    ] = None


def json_schema() -> dict[str, Any]:
    schema = InitialConfig.model_json_schema(by_alias=True)
    return {"$schema": "https://json-schema.org/draft/2020-12/schema", **schema}


def parse(raw: str) -> InitialConfig:
    """Read the file's text. Raises InitialConfigError with every problem found."""
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as error:
        raise InitialConfigError(f"initial.json is not valid JSON (line {error.lineno})") from None
    try:
        return InitialConfig.model_validate(data)
    except ValidationError as error:
        problems = [
            f"{'.'.join(str(part) for part in e['loc']) or '(file)'}: {e['msg']}"
            for e in error.errors(include_input=False, include_url=False)
        ]
        raise InitialConfigError("initial.json is not valid: " + "; ".join(problems)) from None


# --- what the file means -------------------------------------------------------------------------


@dataclass
class PlannedPerson:
    email: str
    name: str
    mobile: str
    status: Literal["owner", "verifier", "searcher"]  # a SEARCHER only as a group's host
    group: str  # their home group's name
    where: str  # where in the file, for messages
    christian: bool = False  # a host who is a searcher marked Christian (D-67)


@dataclass
class Plan:
    church: str
    groups: dict[str, bool] = field(default_factory=dict)  # group name -> led by the OWNER
    leaders: dict[str, str] = field(default_factory=dict)  # group name -> leader email
    locations: dict[str, str] = field(default_factory=dict)  # group name -> where it meets
    areas: dict[str, str] = field(default_factory=dict)  # group name -> its public area
    pins: dict[str, Pin] = field(default_factory=dict)  # group name -> where it is on a map
    meetings: dict[str, Meeting] = field(default_factory=dict)  # group name -> when it meets
    capacities: dict[str, int] = field(default_factory=dict)  # group name -> how many it holds
    hosts: dict[str, str] = field(default_factory=dict)  # group name -> its host's email
    people: list[PlannedPerson] = field(default_factory=list)
    conditions: list[str] = field(default_factory=list)  # the searcher conditions
    provider_conditions: list[str] = field(default_factory=list)

    @property
    def owner(self) -> PlannedPerson:
        return next(p for p in self.people if p.status == "owner")


def _key(name: str) -> str:
    return name.strip().lower()


def plan(config: InitialConfig) -> Plan:
    """Check the rules the schema cannot express, and work out who is who.

    The rules are those of docs/verification.md: one OWNER, who is the ADMIN of their church; one
    leader per group, who leads no other; every person in one home group; email and mobile number
    unique. Raises InitialConfigError with every problem.
    """
    problems: list[str] = []
    org = config.organisation
    admin = org.admin
    if config.owner.email != admin.email:
        problems.append(
            "owner.email must be the email of organisation.admin: the OWNER is the ADMIN of "
            "their own church"
        )
    planned = Plan(
        church=org.name.strip(),
        conditions=list(config.searcher_conditions),
        provider_conditions=list(config.provider_conditions),
    )
    every_condition = planned.conditions + planned.provider_conditions
    if len({_key(c) for c in every_condition}) != len(every_condition):
        problems.append(
            "searcher-conditions, provider-conditions: the same condition is given twice"
        )

    # Every mention of a person, by email.
    mentions: dict[str, list[tuple[str, PersonEntry]]] = {
        admin.email: [("organisation.admin", admin)]
    }
    for j, group in enumerate(org.homegroups):
        if _key(group.name) in {_key(g) for g in planned.groups}:
            problems.append(f"organisation.homegroups[{j}].name: two home groups have this name")
        planned.groups[group.name.strip()] = group.verifier.email == admin.email
        planned.leaders[group.name.strip()] = group.verifier.email
        planned.locations[group.name.strip()] = group.location
        if group.area is not None:
            planned.areas[group.name.strip()] = group.area
        if group.pin is not None:
            planned.pins[group.name.strip()] = group.pin
        if group.meeting is not None:
            planned.meetings[group.name.strip()] = group.meeting
        planned.capacities[group.name.strip()] = group.capacity
        where = f"organisation.homegroups[{j}].verifier"
        mentions.setdefault(group.verifier.email, []).append((where, group.verifier))
        if group.host is not None:
            planned.hosts[group.name.strip()] = group.host.email
            if group.meeting is None:
                problems.append(
                    f"organisation.homegroups[{j}].meeting: a group with a host needs its meeting"
                )

    for j, group in enumerate(org.homegroups):
        if group.host is not None:
            where = f"organisation.homegroups[{j}].host"
            mentions.setdefault(group.host.email, []).append((where, group.host))

    mobiles: dict[str, str] = {}
    for email, found in mentions.items():
        where, first = found[0]
        if any(m.name != first.name or m.mobile != first.mobile for _, m in found[1:]):
            problems.append(f"{where}: the same email is given with different names or mobiles")
        led = [g.name.strip() for g in org.homegroups if g.verifier.email == email]
        hosted = [g.name.strip() for g in org.homegroups if g.host and g.host.email == email]
        if hosted:
            # A host is a member of the group in their home, and only that (decision D-57).
            if email == admin.email or led or len(hosted) > 1:
                problems.append(
                    f"{where}: a host is a member of one group only, never a leader or the ADMIN"
                )
                continue
            if first.mobile in mobiles:
                problems.append(
                    f"{where}: the mobile number is also given at {mobiles[first.mobile]}"
                )
            mobiles.setdefault(first.mobile, where)
            planned.people.append(
                PlannedPerson(
                    email=email,
                    name=first.name,
                    mobile=first.mobile,
                    status="searcher",
                    group=hosted[0],
                    where=where,
                    christian=any(
                        g.host.christian for g in org.homegroups if g.host and g.host.email == email
                    ),
                )
            )
            continue
        if len(led) > 1:
            problems.append(f"{where}: one person can lead only one home group")
            continue
        is_owner = email == admin.email
        group_name = led[0] if led else None
        if is_owner and admin.homegroup is not None:
            chosen = next(
                (g.name.strip() for g in org.homegroups if _key(g.name) == _key(admin.homegroup)),
                None,
            )
            if chosen is None:
                problems.append("organisation.admin.homegroup: no such home group")
            elif group_name is not None and chosen != group_name:
                problems.append(
                    "organisation.admin.homegroup: the ADMIN leads another home group, and a "
                    "leader belongs to the group they lead"
                )
            group_name = group_name or chosen
        if group_name is None:
            if len(org.homegroups) == 1:
                group_name = org.homegroups[0].name.strip()
            else:
                problems.append(
                    "organisation.admin.homegroup: say which home group the ADMIN belongs to "
                    "(they lead none)"
                )
                continue
        if first.mobile in mobiles:
            problems.append(f"{where}: the mobile number is also given at {mobiles[first.mobile]}")
        mobiles.setdefault(first.mobile, where)
        planned.people.append(
            PlannedPerson(
                email=email,
                name=first.name,
                mobile=first.mobile,
                status="owner" if is_owner else "verifier",
                group=group_name,
                where=where,
            )
        )

    if problems:
        raise InitialConfigError("initial.json breaks the rules: " + "; ".join(problems))
    return planned


# --- applying and checking -----------------------------------------------------------------------


def _owner(db: Session) -> Person | None:
    return db.scalar(select(Person).where(Person.status == "owner", Person.closed_at.is_(None)))


def new_setup_code() -> str:
    raw = "".join(secrets.choice(_CODE_ALPHABET) for _ in range(12))
    return "-".join(raw[i : i + 4] for i in range(0, 12, 4))


def normalise_code(code: str) -> str:
    """What the person typed, as stored: upper case, the dashes and spaces optional."""
    raw = "".join(c for c in code.upper() if c.isalnum())
    return "-".join(raw[i : i + 4] for i in range(0, len(raw), 4))


def hash_setup_code(code: str) -> str:
    return hash_token(normalise_code(code))


def apply(db: Session, planned: Plan) -> str:
    """Create the structure in the plan, in one transaction committed here, and return the
    one-time setup code. The database must have no OWNER (an empty installation). Nobody gets a
    password: the OWNER chooses theirs at setup, the leaders through a link."""
    if _owner(db) is not None:
        raise InitialConfigError("Skills is already set up: there is an OWNER")
    # Every home group advertises its public area, so every group created here needs one. A later
    # start only checks the structure, so an installation set up before areas were required still
    # starts; its leaders set their area in the app.
    missing = [name for name in planned.groups if name not in planned.areas]
    if missing:
        raise InitialConfigError(
            "initial.json breaks the rules: every home group needs an area ("
            + ", ".join(sorted(missing))
            + ")"
        )
    person_ids = {p.email: uuid.uuid4() for p in planned.people}
    owner_id = person_ids[planned.owner.email]
    church_id = uuid.uuid4()
    group_ids = {name: uuid.uuid4() for name in planned.groups}
    code = new_setup_code()
    now = datetime.now(UTC)
    try:
        # The church and groups name their ADMIN and leader before those exist: checked at commit.
        db.add(Church(id=church_id, name=planned.church, admin_id=owner_id))
        db.flush()
        for name in planned.groups:
            created = HomeGroup(
                id=group_ids[name],
                church_id=church_id,
                name=name,
                leader_id=person_ids[planned.leaders[name]],
                location=planned.locations.get(name),
                area=planned.areas.get(name),
                capacity=planned.capacities.get(name),
            )
            set_pin(created, planned.pins.get(name))
            set_meeting(created, planned.meetings.get(name))
            db.add(created)
        db.flush()
        hosts = set(planned.hosts.values())
        for person in planned.people:
            db.add(
                Person(
                    id=person_ids[person.email],
                    status=person.status,
                    church_id=church_id,
                    home_group_id=group_ids[person.group],
                    full_name=person.name,
                    email=person.email,
                    mobile_number=person.mobile,
                    password_hash=UNUSABLE_HASH,  # nobody signs in before setup
                    # The group already meets in a host's home (D-57).
                    host_status="host" if person.email in hosts else "none",
                    # Leaders meet the provider conditions by their status (D-67).
                    christian=person.christian or person.status != "searcher",
                )
            )
        db.flush()
        for name, email in planned.hosts.items():
            # The group meets in its host's home: their home offer, already paired (D-57).
            meeting = planned.meetings[name]
            offer = HomeOffer(
                host_id=person_ids[email],
                church_id=church_id,
                location=planned.locations[name],
                area=planned.areas[name],
                capacity=planned.capacities[name],
                group_id=group_ids[name],
                pin_lat=pin.lat if (pin := planned.pins.get(name)) else None,
                pin_lng=pin.lng if pin else None,
                # Free on the group's day for its meeting; its leader may change it inside that.
                days=[meeting.day],
                free_starts=meeting.starts,
                free_ends=meeting.ends,
            )
            db.add(offer)
            db.get_one(HomeGroup, group_ids[name]).host_id = person_ids[email]
        db.flush()
        for person in planned.people:
            # Nobody in the app set these statuses: an operator change, as for the first OWNER.
            db.add(
                StatusChange(
                    person_id=person_ids[person.email],
                    from_status=None,
                    to_status=person.status,
                    changed_by_id=None,
                    kind="operator",
                )
            )
        for applies_to, wordings in (
            ("searcher", planned.conditions),
            ("provider", planned.provider_conditions),
        ):
            for position, wording in enumerate(wordings, start=1):
                db.add(
                    VerificationCondition(applies_to=applies_to, position=position, wording=wording)
                )
        db.add(InitialSetup(id=1, code_hash=hash_setup_code(code), code_created_at=now))
        db.commit()
    except (IntegrityError, DataError):
        db.rollback()
        raise InitialConfigError(
            "initial.json could not be applied: the database refused it (nothing was created)"
        ) from None
    return code


def differences(db: Session, planned: Plan) -> list[str]:
    """What in the file's structure the database does not have: the church, its home groups, and
    which of them the OWNER leads. People's details are never compared: they live only in the
    database. More in the database (groups started in the app) is fine."""
    found: list[str] = []
    owner = _owner(db)
    church = db.scalar(
        select(Church).where(
            func.lower(Church.name) == _key(planned.church), Church.closed_at.is_(None)
        )
    )
    if church is None:
        return [f"there is no open church named {planned.church!r}"]
    if owner is None or church.admin_id != owner.id:
        found.append(f"the OWNER is not the ADMIN of {planned.church!r}")
    for name, led_by_owner in planned.groups.items():
        group = db.scalar(
            select(HomeGroup).where(
                HomeGroup.church_id == church.id,
                func.lower(HomeGroup.name) == _key(name),
                HomeGroup.closed_at.is_(None),
            )
        )
        if group is None:
            found.append(f"the church {planned.church!r} has no open home group {name!r}")
        elif owner is not None and (group.leader_id == owner.id) != led_by_owner:
            found.append(
                f"the home group {name!r} is "
                + ("not led by the OWNER" if led_by_owner else "led by the OWNER")
            )
    return found


def fill_locations(db: Session, planned: Plan) -> int:
    """Give each of the file's groups that has no location, pin, area, meeting or capacity the
    file's.
    What was set in the app is kept: the file never overwrites it. Returns how many groups got
    something."""
    church = db.scalar(
        select(Church).where(
            func.lower(Church.name) == _key(planned.church), Church.closed_at.is_(None)
        )
    )
    if church is None:
        return 0
    filled = 0
    for name, location in planned.locations.items():
        group = db.scalar(
            select(HomeGroup).where(
                HomeGroup.church_id == church.id,
                func.lower(HomeGroup.name) == _key(name),
                HomeGroup.closed_at.is_(None),
            )
        )
        if group is None:
            continue
        changed = False
        if group.location is None:
            group.location = location
            changed = True
        pin = planned.pins.get(name)
        if group.pin_lat is None and pin is not None:
            set_pin(group, pin)
            changed = True
        area = planned.areas.get(name)
        if group.area is None and area is not None:
            group.area = area
            changed = True
        meeting = planned.meetings.get(name)
        if group.meeting_day is None and meeting is not None:
            set_meeting(group, meeting)
            changed = True
        capacity = planned.capacities.get(name)
        if group.capacity is None and capacity is not None:
            group.capacity = capacity
            changed = True
        filled += changed
    return filled


def open_setup(db: Session) -> InitialSetup | None:
    """The setup row while setup is not complete (locked for update), else None."""
    return db.scalar(
        select(InitialSetup).where(InitialSetup.completed_at.is_(None)).with_for_update()
    )


Outcome = Literal["no_file", "applied", "awaiting_setup", "matches"]


@dataclass
class Result:
    outcome: Outcome
    code: str | None = None  # a new one-time setup code, while setup is not complete


def apply_or_check(db: Session, config: InitialConfig) -> Result:
    """Apply the config to an empty database, or check it against one that is set up. While
    setup is not complete, a new setup code replaces the old one."""
    planned = plan(config)
    db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:key))"), {"key": _LOCK_KEY})
    if _owner(db) is None:
        return Result("applied", apply(db, planned))
    found = differences(db, planned)
    if found:
        db.rollback()  # ends the transaction and its lock; nothing was changed
        raise InitialConfigError(
            "initial.json does not match the database: "
            + "; ".join(found)
            + ". Update the file (or remove it) after a change made in the app."
        )
    filled = fill_locations(db, planned)
    setup = open_setup(db)
    if setup is None:
        if filled:
            db.commit()
        else:
            db.rollback()
        return Result("matches")
    code = new_setup_code()
    setup.code_hash = hash_setup_code(code)
    setup.code_created_at = datetime.now(UTC)
    db.commit()
    return Result("awaiting_setup", code)


def _log_code(settings: Settings, code: str) -> None:
    page = f"{settings.frontend_base_url.rstrip('/')}/setup"
    # Like a password reset link, the setup code is deliberately logged: whoever can read the
    # server log is trusted to set Skills up. Only its hash is stored.
    logger.warning(
        "Skills is waiting to be set up. Open %s and enter the one-time setup code %s "
        "(a new code is written at each start until setup is complete)",
        page,
        code,
        extra={"reset_link": code},
    )


def run_at_startup(settings: Settings, session_factory: Callable[[], Session]) -> Outcome:
    """Called when the API starts. Raises InitialConfigError, which stops the start-up."""
    app_config.set_homepage(None)
    app_config.set_purpose(None)
    app_config.set_mission_statement(None)
    app_config.set_labels({})
    app_config.set_currency(None)
    if not settings.initial_config_path:
        return "no_file"
    path = Path(settings.initial_config_path)
    if not path.is_file():
        logger.info("No initial config at %s: starting without one", path)
        return "no_file"
    config = parse(path.read_text(encoding="utf-8"))
    homepage = config.homepage
    app_config.set_homepage(
        Homepage(title=homepage.title, blurb=homepage.blurb) if homepage else None
    )
    app_config.set_purpose(config.purpose)
    app_config.set_mission_statement(config.mission_statement)
    app_config.set_labels(config.labels.terms() if config.labels else {})
    app_config.set_currency(config.currency)
    with session_factory() as db:
        result = apply_or_check(db, config)
    if result.outcome == "applied":
        logger.info(
            "Initial config applied: the church, %d home groups, %d searcher and %d provider "
            "conditions",
            len(config.organisation.homegroups),
            len(config.searcher_conditions),
            len(config.provider_conditions),
        )
    elif result.outcome == "matches":
        logger.info("Initial config matches the database")
    if result.code is not None:
        _log_code(settings, result.code)
    return result.outcome


def _main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="The JSON Schema of initial.json")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write-schema", action="store_true", help=f"write {SCHEMA_FILE.name}")
    mode.add_argument("--check-schema", action="store_true", help="fail when it is out of date")
    args = parser.parse_args(argv)
    wanted = json.dumps(json_schema(), indent=2, sort_keys=True) + "\n"
    if args.write_schema:
        SCHEMA_FILE.write_text(wanted, encoding="utf-8")
        return 0
    current = SCHEMA_FILE.read_text(encoding="utf-8") if SCHEMA_FILE.is_file() else ""
    if current != wanted:
        print(f"{SCHEMA_FILE} is out of date: run --write-schema", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(_main())
