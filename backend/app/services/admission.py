"""Admitting and declining applicants (docs/verification.md, "Joining").

A leader (VERIFIER) acts on applicants of their own home group, an ADMIN on those of their church,
the OWNER on anyone's. A person out of scope, or who does not exist, is the same `404`. The checks
are the permission functions; this module loads what they need, takes the row locks, and changes
everything in one transaction: the status, who set it, the history row and the notification.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Person
from app.models.setup import VerificationCondition
from app.models.trust import Notification, StatusChange, VouchLink
from app.schemas.setup import VerificationConditionOut
from app.services import account_closing, provider_upgrade, vouching
from app.services.locks import locked_in_scope
from app.services.permissions import (
    can_admit,
    can_decline,
    can_decline_upgrade,
    is_verifier,
)

ADMITTED = "admitted"  # notification kind: a leader admitted you


def current_conditions(db: Session, applies_to: str) -> list[str]:
    """The wording of one list of conditions (`searcher` or `provider`), in order; empty when
    there are none."""
    return list(
        db.scalars(
            select(VerificationCondition.wording)
            .where(VerificationCondition.applies_to == applies_to)
            .order_by(VerificationCondition.position)
        )
    )


def condition_list(db: Session) -> list[VerificationConditionOut]:
    """Both lists, the searcher conditions first, each in its own order."""
    return [
        VerificationConditionOut(applies_to=applies_to, position=i, wording=wording)
        for applies_to in ("searcher", "provider")
        for i, wording in enumerate(current_conditions(db, applies_to), start=1)
    ]


def conditions_for(db: Session, to: str, testimony: bool = False) -> list[str]:
    """What a verifier confirms to admit someone as `to` (D-66): the searcher conditions, and for a
    provider, or a Christian searcher (`testimony`, D-67), the provider conditions after them."""
    conditions = current_conditions(db, "searcher")
    if to == "provider" or testimony:
        conditions += current_conditions(db, "provider")
    return conditions


def admit(
    db: Session,
    actor: Person,
    person_id: uuid.UUID,
    to: str,
    confirmed_conditions: list[str] | None = None,
    testimony: bool = False,
) -> Person:
    """Admitting someone confirms the conditions for the status they are admitted to: the request
    must name each, searcher conditions first (`409 conditions_not_confirmed` otherwise), and the
    history keeps the wording. A searcher admitted with `testimony` also meets the provider
    conditions: a Christian searcher (D-67)."""
    applicant = locked_in_scope(db, actor, person_id)
    testimony = testimony and to == "searcher"
    conditions = conditions_for(db, to, testimony)
    if [c.strip() for c in confirmed_conditions or []] != conditions:
        raise ApiError(
            409,
            "conditions_not_confirmed",
            "Confirm every verification condition before you admit",
        )
    waiting_for_provider = (
        applicant.status == "searcher" and applicant.requested_status == "provider"
    )
    if not (applicant.status == "pending" or (to == "provider" and waiting_for_provider)):
        raise ApiError(409, "not_pending", "This person is not waiting to be admitted")
    if applicant.home_group_id is None:
        # Waiting to be placed: a leader takes them into a group first, and admits them there.
        raise ApiError(409, "not_placed", "This person is not in a home group yet")
    if not can_admit(actor, applicant, to, vouching.live_voucher_ids(db, applicant)):
        raise ApiError(
            409, "not_enough_vouches", "A provider needs a vouch from someone besides you"
        )
    previous = applicant.status
    applicant.status = to
    applicant.status_set_by_id = actor.id
    if testimony:
        applicant.testimony_confirmed = True
    # Admitted as a searcher while applying to provide: the person goes on collecting vouches.
    if not (to == "searcher" and applicant.requested_status == "provider"):
        applicant.requested_status = None
        db.execute(
            update(VouchLink)
            .where(VouchLink.person_id == applicant.id, VouchLink.revoked_at.is_(None))
            .values(revoked_at=datetime.now(UTC))
        )
    db.add(
        StatusChange(
            person_id=applicant.id,
            from_status=previous,
            to_status=to,
            changed_by_id=actor.id,
            kind="admit",
            confirmed_conditions=conditions,
        )
    )
    db.add(Notification(person_id=applicant.id, kind=ADMITTED, subject_id=actor.id))
    _commit(db)
    return applicant


def confirm_testimony(
    db: Session, actor: Person, person_id: uuid.UUID, confirmed_conditions: list[str]
) -> Person:
    """A leader confirms the provider conditions (such as a credible testimony) for a searcher in
    their scope, who becomes a Christian searcher (D-67). The request names each provider condition
    (`409 conditions_not_confirmed`); the history keeps the wording as a "testimony" change."""
    person = locked_in_scope(db, actor, person_id)
    if person.status != "searcher" or not is_verifier(actor):
        raise ApiError(409, "not_searcher", "Only a searcher's testimony is confirmed")
    if person.testimony_confirmed:
        raise ApiError(409, "already_confirmed", "This searcher's testimony is already confirmed")
    conditions = current_conditions(db, "provider")
    if [c.strip() for c in confirmed_conditions] != conditions:
        raise ApiError(
            409,
            "conditions_not_confirmed",
            "Confirm every provider condition first",
        )
    person.testimony_confirmed = True
    db.add(
        StatusChange(
            person_id=person.id,
            from_status="searcher",
            to_status="searcher",
            changed_by_id=actor.id,
            kind="testimony",
            confirmed_conditions=conditions,
        )
    )
    _commit(db)
    return person


def decline(db: Session, actor: Person, person_id: uuid.UUID) -> None:
    """Close an application. Nobody is revoked; the person can sign up again later. For a searcher
    who asked to become a provider, only the request ends."""
    applicant = locked_in_scope(db, actor, person_id)
    if can_decline_upgrade(actor, applicant):
        # A searcher who asked to become a provider: the request ends, the account stays.
        provider_upgrade.end_request(db, applicant, actor)
        _commit(db)
        return
    if not can_decline(actor, applicant):
        raise ApiError(409, "not_pending", "This person is not waiting to be admitted")
    account_closing.clear_account(db, applicant, datetime.now(UTC))
    _commit(db)


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        # The database refuses a state the checks above did not foresee, such as a change that
        # would break a rule of the model. Nothing is half done.
        db.rollback()
        raise ApiError(
            409, "state_changed", "This person changed meanwhile. Reload and retry."
        ) from None
