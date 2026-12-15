"""How many things wait for the person in each menu of a leader: the small numbers on Leader,
Admin and Owner. Each count is what the matching pages list for them to act on."""

import uuid

from pydantic import BaseModel
from sqlalchemy import Select, and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.church import HomeGroup, Person
from app.models.enums import STATUS_RANK
from app.models.labels import SkillSuggestion
from app.models.trust import AdminHandoverRequest, HandoverRequest, MoveRequest
from app.models.volunteers import HomeOffer
from app.services import step_down, verifier_views
from app.services.feedback import new_count_query


class ToDo(BaseModel):
    leader: int  # applicants and provider requests to decide, people to re-check, moves to agree,
    # and people in the church waiting to be placed in a group
    admin: int  # volunteer homes to pair and step-down requests to decide; for an ADMIN, an
    # OWNER handover
    owner: int  # the ADMINs' requests to hand over


def _count(db: Session, query: Select[tuple[uuid.UUID]]) -> int:
    return db.scalar(select(func.count()).select_from(query.subquery())) or 0


def _moves_to_agree(db: Session, person: Person) -> int:
    led = select(HomeGroup.id).where(
        HomeGroup.leader_id == person.id, HomeGroup.closed_at.is_(None)
    )
    query = select(MoveRequest.id).where(
        MoveRequest.completed_at.is_(None),
        MoveRequest.cancelled_at.is_(None),
        or_(
            and_(
                MoveRequest.from_group_id.in_(led), MoveRequest.agreed_by_from_leader_at.is_(None)
            ),
            and_(MoveRequest.to_group_id.in_(led), MoveRequest.agreed_by_to_leader_at.is_(None)),
        ),
    )
    return _count(db, query)


def _waiting_to_be_placed(db: Session, person: Person) -> int:
    """People in the church waiting for a leader to place them, for someone who leads a group."""
    leads = db.scalar(
        select(HomeGroup.id).where(HomeGroup.leader_id == person.id, HomeGroup.closed_at.is_(None))
    )
    if leads is None:
        return 0
    query = select(Person.id).where(
        Person.church_id == person.church_id,
        Person.status == "pending",
        Person.closed_at.is_(None),
        Person.placement_area.is_not(None),
    )
    return _count(db, query)


def counts(db: Session, person: Person) -> ToDo:
    rank = STATUS_RANK.get(person.status, 0)
    if person.status == "revoked" or rank < STATUS_RANK["verifier"]:
        return ToDo(leader=0, admin=0, owner=0)
    leader = (
        verifier_views.applicants(db, person, 1, 0).total
        + verifier_views.flagged(db, person, 1, 0).total
        + _moves_to_agree(db, person)
        + _waiting_to_be_placed(db, person)
    )
    admin = 0
    if rank >= STATUS_RANK["admin"]:
        # Only the ADMIN of a church pairs its volunteers (the OWNER in their own church): the
        # homes of admitted members waiting for a leader.
        requests = (
            select(HomeOffer.id)
            .join(Person, Person.id == HomeOffer.host_id)
            .where(
                HomeOffer.church_id == person.church_id,
                HomeOffer.group_id.is_(None),
                HomeOffer.withdrawn_at.is_(None),
                Person.closed_at.is_(None),
                Person.status.in_(("searcher", "provider")),
            )
        )
        if person.status == "admin":
            offered = select(HandoverRequest.id).where(
                HandoverRequest.new_owner_id == person.id,
                HandoverRequest.accepted_at.is_(None),
                HandoverRequest.cancelled_at.is_(None),
            )
            admin += _count(db, offered)
        admin += _count(db, requests) + _count(db, step_down.open_query(person))
    owner = 0
    if person.status == "owner":
        owner = (
            _count(
                db, select(AdminHandoverRequest.id).where(AdminHandoverRequest.outcome.is_(None))
            )
            + _count(db, select(SkillSuggestion.id))
            + _count(db, new_count_query())
        )
    return ToDo(leader=leader, admin=admin, owner=owner)
