import uuid
from typing import Annotated, Literal, cast

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.config import Settings, get_settings
from app.core.db import get_session
from app.models.church import Person
from app.schemas.moves import DirectMove, Moved
from app.schemas.setup import VerificationConditionList
from app.schemas.signup import (
    GroupInvitationCreated,
    GroupInvitationList,
    GroupInvitationSummary,
)
from app.schemas.verifier import (
    AdmitRequest,
    AdmitResult,
    ApplicantList,
    FlaggedList,
    Limit,
    MemberList,
    Offset,
    PersonDetail,
    RevokedList,
    StatusRequest,
    StatusResult,
    TestimonyRequest,
)
from app.services import admission, moves, revocation, signup, verifier_views

router = APIRouter(prefix="/verifier", tags=["verifier"])

# A leader: VERIFIER or higher.
Verifier = Annotated[Person, Depends(current_person("verifier"))]


@router.post("/group-invitations", status_code=status.HTTP_201_CREATED)
def create_group_invitation(
    leader: Verifier,
    db: Annotated[Session, Depends(get_session)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> GroupInvitationCreated:
    """A new link into your own home group. The token is shown once; only a hash is kept."""
    invitation, token = signup.create_group_invitation(db, settings, leader)
    return GroupInvitationCreated(id=invitation.id, token=token, expires_at=invitation.expires_at)


@router.get("/group-invitations")
def list_group_invitations(
    leader: Verifier, db: Annotated[Session, Depends(get_session)]
) -> GroupInvitationList:
    """The links into your home group that still work (the tokens are not shown again)."""
    return GroupInvitationList(
        items=[
            GroupInvitationSummary(id=i.id, created_at=i.created_at, expires_at=i.expires_at)
            for i in signup.active_invitations(db, leader)
        ]
    )


@router.delete("/group-invitations/{invitation_id}", status_code=status.HTTP_204_NO_CONTENT)
def revoke_group_invitation(
    invitation_id: uuid.UUID, leader: Verifier, db: Annotated[Session, Depends(get_session)]
) -> Response:
    signup.revoke_invitation(db, leader, invitation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


Page = Annotated[Limit, Query()]
From = Annotated[Offset, Query()]


@router.get("/applicants")
def applicants(
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
    limit: Page = 50,
    offset: From = 0,
    home_group_id: uuid.UUID | None = None,
) -> ApplicantList:
    """PENDING applicants in scope, the most vouched first. No phone numbers. Filter by
    `home_group_id`."""
    return verifier_views.applicants(db, verifier, limit, offset, home_group_id)


@router.get("/members")
def members(
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
    limit: Page = 50,
    offset: From = 0,
    status_filter: Annotated[
        Literal["searcher", "provider", "verifier", "admin", "owner"] | None,
        Query(alias="status"),
    ] = None,
    home_group_id: uuid.UUID | None = None,
    church_id: uuid.UUID | None = None,
    name: Annotated[str | None, Query(max_length=100)] = None,
) -> MemberList:
    """Admitted people in scope, by name. Filter by `status`, `home_group_id`, `church_id`
    or `name` (a part of the name, any case)."""
    return verifier_views.members(
        db,
        verifier,
        limit,
        offset,
        status=status_filter,
        home_group_id=home_group_id,
        church_id=church_id,
        name=name,
    )


@router.get("/revoked")
def revoked(
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
    limit: Page = 50,
    offset: From = 0,
    home_group_id: uuid.UUID | None = None,
) -> RevokedList:
    """Revoked people in scope, by name. Filter by `home_group_id` (the group they were in)."""
    return verifier_views.revoked(db, verifier, limit, offset, home_group_id)


@router.get("/flagged")
def flagged(
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
    limit: Page = 50,
    offset: From = 0,
    home_group_id: uuid.UUID | None = None,
) -> FlaggedList:
    """People to re-check in scope, by name. Filter by `home_group_id`."""
    return verifier_views.flagged(db, verifier, limit, offset, home_group_id)


@router.get("/people/{person_id}")
def person(
    person_id: uuid.UUID, verifier: Verifier, db: Annotated[Session, Depends(get_session)]
) -> PersonDetail:
    """One person in scope, with their history, chain of trust and mobile number. Each call is
    logged (who looked at whom, never the number); `404` for anyone out of scope."""
    return verifier_views.person_detail(db, verifier, person_id)


@router.get("/conditions")
def conditions(
    verifier: Verifier, db: Annotated[Session, Depends(get_session)]
) -> VerificationConditionList:
    """The conditions a verifier ticks before Admit (story S100, D-66): the searcher conditions,
    then the provider conditions, each in order. Empty when Skills was set up without them."""
    return VerificationConditionList(items=admission.condition_list(db))


@router.post("/people/{person_id}/admit")
def admit(
    person_id: uuid.UUID,
    body: AdmitRequest,
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
) -> AdmitResult:
    """Admit an applicant as a searcher or a provider. A provider needs a live vouch from
    someone besides you (`409 not_enough_vouches`). `confirmed_conditions` must be the wording of
    every searcher condition, followed for a provider by every provider condition, in order
    (`409 conditions_not_confirmed`). A searcher admitted with `testimony` (and the provider
    conditions after the searcher ones) is a Christian searcher (D-67)."""
    admitted = admission.admit(
        db, verifier, person_id, body.to, body.confirmed_conditions, body.testimony
    )
    return AdmitResult(
        id=admitted.id,
        status=admitted.status,
        requested_status=admitted.requested_status,
        testimony_confirmed=admitted.testimony_confirmed,
    )


@router.post("/people/{person_id}/testimony")
def confirm_testimony(
    person_id: uuid.UUID,
    body: TestimonyRequest,
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
) -> AdmitResult:
    """Confirm the provider conditions (such as a credible testimony) for a searcher in your
    scope, who becomes a Christian searcher and may then vouch and lead (D-67).
    `confirmed_conditions` must be the wording of every provider condition, in order
    (`409 conditions_not_confirmed`); a person who is not a searcher is `409 not_searcher`, and one
    already confirmed `409 already_confirmed`."""
    person = admission.confirm_testimony(db, verifier, person_id, body.confirmed_conditions)
    return AdmitResult(
        id=person.id,
        status=person.status,
        requested_status=person.requested_status,
        testimony_confirmed=person.testimony_confirmed,
    )


@router.post("/people/{person_id}/decline", status_code=status.HTTP_204_NO_CONTENT)
def decline(
    person_id: uuid.UUID, verifier: Verifier, db: Annotated[Session, Depends(get_session)]
) -> Response:
    """Close an application. Nobody is revoked, and the person can sign up again."""
    admission.decline(db, verifier, person_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


def _status_result(person: Person) -> StatusResult:
    return StatusResult(
        id=person.id,
        status=person.status,
        home_group_id=person.home_group_id,
        flagged_for_recheck=person.flagged_for_recheck,
    )


@router.put("/people/{person_id}/status")
def set_status(
    person_id: uuid.UUID,
    body: StatusRequest,
    verifier: Verifier,
    db: Annotated[Session, Depends(get_session)],
) -> StatusResult:
    """Revoke a person in scope who is below you, or reinstate a revoked one into a home group
    (`home_group_id`). A leader is replaced first (`409 successor_required`). A revocation made
    by a higher leader cannot be undone by a lower one (`403 status_not_allowed`)."""
    if body.to == "revoked":
        return _status_result(
            revocation.revoke(db, verifier, person_id, body.successor_id, body.group_successor_id)
        )
    group_id = cast(uuid.UUID, body.home_group_id)  # the request model guarantees it
    return _status_result(revocation.reinstate(db, verifier, person_id, body.to, group_id))


@router.post("/people/{person_id}/reconfirm")
def reconfirm(
    person_id: uuid.UUID, verifier: Verifier, db: Annotated[Session, Depends(get_session)]
) -> StatusResult:
    """Clear the re-check flag of a person in scope. You become the new link in their chain of
    trust. `409 not_flagged` if there is no flag."""
    return _status_result(revocation.reconfirm(db, verifier, person_id))


@router.post("/people/{person_id}/move")
def move(
    person_id: uuid.UUID,
    body: DirectMove,
    admin: Annotated[Person, Depends(current_person("admin"))],
    db: Annotated[Session, Depends(get_session)],
) -> Moved:
    """An ADMIN (of the person's church) or the OWNER moves an admitted member to another open home
    group of the church, without the agreements a move by request needs. A leader steps down first
    (`409 leads_a_group`); the member is told, and so are both leaders."""
    return moves.moved_view(db, moves.move_directly(db, admin, person_id, body.home_group_id))
