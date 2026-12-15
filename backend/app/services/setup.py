"""Completing the setup of Skills from the initial config (story S100).

docs/verification.md, "Creating a church": the structure from `initial.json` is created on the
first start, with placeholder details and no passwords, and a one-time setup code is written to the
server log (app/services/initial_config.py). With that code the OWNER, on the setup page:

- enters their own name, email, mobile number and password;
- enters the name, email and mobile number of every leader in the file;
- confirms or edits the wording of the searcher and provider conditions, fixed from then on.

The code then stops working. Each leader gets a set-your-password link (written to the server log
until email is available) and chooses their own password: nobody knows another person's password.
"""

import logging
from datetime import UTC, datetime, timedelta

from sqlalchemy import delete, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import ApiError
from app.core.security import hash_password, hash_token, new_opaque_token
from app.models.auth import PasswordResetToken
from app.models.church import Church, HomeGroup, Person
from app.models.setup import InitialSetup, VerificationCondition
from app.schemas.setup import SetupPerson, SetupRequest, SetupView
from app.services import admission
from app.services.initial_config import hash_setup_code, open_setup

logger = logging.getLogger(__name__)


def _invalid_code() -> ApiError:
    # The same answer for a wrong code and for a setup that is already complete.
    return ApiError(400, "invalid_setup_code", "The setup code is not valid")


def _checked(db: Session, code: str) -> InitialSetup:
    setup = open_setup(db)
    if setup is None or setup.code_hash != hash_setup_code(code):
        db.rollback()
        raise _invalid_code()
    return setup


def _people(db: Session) -> tuple[Person, list[Person]]:
    """The OWNER, the leaders and the hosts created from the file: before setup nobody else leads
    or hosts."""
    rows = db.scalars(
        select(Person)
        .where(
            or_(Person.status.in_(("owner", "admin", "verifier")), Person.host_status == "host"),
            Person.closed_at.is_(None),
        )
        .order_by(Person.created_at, Person.id)
    ).all()
    owner = next(p for p in rows if p.status == "owner")
    return owner, [p for p in rows if p is not owner]


def lookup(db: Session, code: str) -> SetupView:
    """What the setup page shows: the church, everyone named in the file with the placeholder
    details, and the default wording of the conditions."""
    _checked(db, code)
    owner, others = _people(db)
    church = db.get_one(Church, owner.church_id)
    led = {
        g.leader_id: g.name
        for g in db.scalars(
            select(HomeGroup).where(HomeGroup.church_id == church.id, HomeGroup.closed_at.is_(None))
        )
    }

    def view(person: Person) -> SetupPerson:
        group = db.get_one(HomeGroup, person.home_group_id)
        return SetupPerson(
            id=person.id,
            role="owner" if person is owner else "verifier" if led.get(person.id) else "host",
            home_group=group.name,
            leads=led.get(person.id),
            name=person.full_name or "",
            email=person.email or "",
            mobile_number=person.mobile_number or "",
        )

    searcher = admission.current_conditions(db, "searcher")
    provider = admission.current_conditions(db, "provider")
    db.rollback()  # releases the row lock; nothing changed
    return SetupView(
        church=church.name,
        people=[view(owner), *(view(p) for p in others)],
        searcher_conditions=searcher,
        provider_conditions=provider,
    )


def complete(db: Session, settings: Settings, body: SetupRequest) -> None:
    """Save the real details, the OWNER's password and the conditions, end the setup code, and
    write a set-your-password link for each leader to the log. All in one transaction."""
    setup = _checked(db, body.code)
    owner, others = _people(db)
    given = {p.id: p for p in body.people}
    if len(given) != len(body.people) or set(given) != {p.id for p in others}:
        db.rollback()
        raise ApiError(
            422,
            "validation_error",
            "Give the details of everyone in the initial config, once each",
            details={
                "fields": [{"field": "people", "message": "one entry for each leader and host"}]
            },
        )
    emails = [body.owner.email, *(p.email for p in body.people)]
    mobiles = [body.owner.mobile_number, *(p.mobile_number for p in body.people)]
    if len(set(emails)) != len(emails) or len(set(mobiles)) != len(mobiles):
        db.rollback()
        raise ApiError(409, "account_exists", "Each person needs their own email and mobile number")

    now = datetime.now(UTC)
    owner.full_name = body.owner.name
    owner.email = body.owner.email
    owner.mobile_number = body.owner.mobile_number
    owner.password_hash = hash_password(body.owner.password.get_secret_value())
    for person in others:
        details = given[person.id]
        person.full_name = details.name
        person.email = details.email
        person.mobile_number = details.mobile_number

    db.execute(delete(VerificationCondition))
    db.flush()
    for applies_to, wordings in (
        ("searcher", body.searcher_conditions),
        ("provider", body.provider_conditions),
    ):
        for position, wording in enumerate(wordings, start=1):
            db.add(VerificationCondition(applies_to=applies_to, position=position, wording=wording))

    setup.code_hash = None
    setup.completed_at = now

    links: list[tuple[str, str]] = []
    for person in others:
        token = new_opaque_token()
        db.add(
            PasswordResetToken(
                user_id=person.id,
                token_hash=hash_token(token),
                expires_at=now + timedelta(days=settings.setup_link_days),
            )
        )
        links.append(
            (
                person.email or "",
                f"{settings.frontend_base_url.rstrip('/')}/set-password?token={token}",
            )
        )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(
            409, "account_exists", "An email or mobile number is already used by another account"
        ) from None

    logger.info("Skills is set up: the OWNER can sign in")
    for email, link in links:
        # Deliberately logged until email delivery exists, like a password reset link.
        logger.info(
            "Set-your-password link for %s, valid %s days: %s",
            email,
            settings.setup_link_days,
            link,
            extra={"reset_link": link},
        )
