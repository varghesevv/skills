"""Volunteer leaders and volunteer homes, paired by the church's ADMIN into new home groups
(docs/verification.md, "Volunteers"; decision D-57).

Any admitted SEARCHER or PROVIDER who leads no group can offer to lead, saying when they are free
and how far they will travel. Anyone can offer their home (an applicant when joining), for one
weekly time. The ADMIN (the OWNER in their own church) pairs a leader with a home: in one step the
group is created with the home's details, the leader moves in as its VERIFIER and the host moves
in as a member. Keeping hosting in step with everything else is `hosting.py`'s.
"""

import uuid
from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Church, HomeGroup, Person
from app.models.trust import Notification, StatusChange
from app.models.volunteers import HomeOffer, LeaderOffer, LeaderOfferSlot
from app.schemas.church import IdName
from app.schemas.meeting import Meeting, meeting_of, set_meeting
from app.schemas.volunteers import (
    HomeOfferIn,
    HomeOfferOut,
    HomeWithLeaders,
    LeaderOfferIn,
    LeaderOfferOut,
    MyVolunteering,
    Pairing,
    VolunteerBoard,
)
from app.services.hosting import settle_host_status
from app.services.locks import lock_people
from app.services.permissions import appoints_leaders_in
from app.services.succession import LEADER_APPOINTED

LEADER_VOLUNTEERED = "leader_volunteered"  # to the ADMIN: a member offers to lead (subject: them)
HOME_VOLUNTEERED = "home_volunteered"  # to the ADMIN: someone offers their home (subject: them)
HOME_PAIRED = "home_paired"  # to the host: a group now meets in their home (subject: its leader)

MEMBERS = ("searcher", "provider")


def _name(person: Person | None) -> str:
    return (person.full_name if person else None) or ""


def _id_name(person: Person) -> IdName:
    return IdName(id=person.id, name=_name(person))


def _slots(db: Session, offer: LeaderOffer) -> list[Meeting]:
    rows = db.scalars(
        select(LeaderOfferSlot)
        .where(LeaderOfferSlot.offer_id == offer.id)
        .order_by(LeaderOfferSlot.day, LeaderOfferSlot.starts)
    )
    return [Meeting(day=r.day, starts=r.starts, ends=r.ends) for r in rows]


def _leader_view(db: Session, offer: LeaderOffer) -> LeaderOfferOut:
    person = db.get(Person, offer.person_id)
    return LeaderOfferOut(
        id=offer.id,
        person=IdName(id=offer.person_id, name=_name(person)),
        availability=_slots(db, offer),
        area=offer.area,
        travel_km=offer.travel_km,
    )


def _slot(offer: HomeOffer) -> Meeting:
    """A home offer always has its time (ck_home_offers_has_slot)."""
    slot = meeting_of(offer)
    if slot is None:  # cannot happen
        raise ApiError(409, "state_changed", "This offer changed meanwhile. Reload.")
    return slot


def _home_view(db: Session, offer: HomeOffer) -> HomeOfferOut:
    host = db.get(Person, offer.host_id)
    group = db.get(HomeGroup, offer.group_id) if offer.group_id else None
    slot = _slot(offer)
    return HomeOfferOut(
        id=offer.id,
        host=IdName(id=offer.host_id, name=_name(host)),
        host_admitted=host is not None and host.status in MEMBERS,
        location=offer.location,
        area=offer.area,
        slot=slot,
        capacity=offer.capacity,
        group=IdName(id=group.id, name=group.name) if group else None,
    )


def _open_leader_offer(db: Session, person_id: uuid.UUID) -> LeaderOffer | None:
    return db.scalar(
        select(LeaderOffer).where(
            LeaderOffer.person_id == person_id, LeaderOffer.closed_at.is_(None)
        )
    )


def _homes_of(db: Session, person_id: uuid.UUID) -> list[HomeOffer]:
    """Their home offers still open or in use, oldest first."""
    return list(
        db.scalars(
            select(HomeOffer)
            .where(HomeOffer.host_id == person_id, HomeOffer.withdrawn_at.is_(None))
            .order_by(HomeOffer.created_at)
        )
    )


def mine(db: Session, person: Person) -> MyVolunteering:
    offer = _open_leader_offer(db, person.id)
    return MyVolunteering(
        host_status=person.host_status,
        leader_offer=_leader_view(db, offer) if offer else None,
        home_offers=[_home_view(db, h) for h in _homes_of(db, person.id)],
    )


def _tell_admin(db: Session, church_id: uuid.UUID, kind: str, about: Person) -> None:
    church = db.get(Church, church_id)
    if church is not None and church.admin_id is not None and church.admin_id != about.id:
        db.add(Notification(person_id=church.admin_id, kind=kind, subject_id=about.id))


# A refusal changes nothing: it is raised before anything is written, and the request's session
# ends with a rollback (which also lets go of the locks taken).


def _commit(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        raise ApiError(
            409, "state_changed", "Something changed meanwhile. Reload and try again."
        ) from None


def _me(db: Session, person: Person) -> Person:
    me = lock_people(db, [person.id]).get(person.id)
    if me is None or me.closed_at is not None or me.status == "revoked":
        raise ApiError(403, "not_admitted", "This is not available to you")
    return me


def offer_to_lead(db: Session, person: Person, body: LeaderOfferIn) -> LeaderOfferOut:
    """Open (or change) your offer to lead a home group. Only a SEARCHER or a PROVIDER, who
    therefore leads no group."""
    me = _me(db, person)
    if me.status not in MEMBERS:
        raise ApiError(
            403,
            "status_not_allowed",
            "Only an admitted searcher or provider who leads no home group offers to lead",
        )
    offer = _open_leader_offer(db, me.id)
    new = offer is None
    if offer is None:
        offer = LeaderOffer(person_id=me.id, church_id=me.church_id, area="", travel_km=1)
        db.add(offer)
    offer.area = body.area
    offer.travel_km = body.travel_km
    db.flush()
    for old in db.scalars(select(LeaderOfferSlot).where(LeaderOfferSlot.offer_id == offer.id)):
        db.delete(old)
    for slot in body.availability:
        db.add(LeaderOfferSlot(offer_id=offer.id, day=slot.day, starts=slot.starts, ends=slot.ends))
    if new:
        _tell_admin(db, me.church_id, LEADER_VOLUNTEERED, me)
    _commit(db)
    return _leader_view(db, offer)


def withdraw_leader_offer(db: Session, person: Person) -> None:
    me = _me(db, person)
    offer = _open_leader_offer(db, me.id)
    if offer is None:
        raise ApiError(404, "not_found", "You have no open offer to lead")
    offer.closed_at = datetime.now(UTC)
    _commit(db)


def add_home(db: Session, person: Person, body: HomeOfferIn) -> HomeOfferOut:
    """Offer your home, at one weekly time. An applicant, a SEARCHER or a PROVIDER; not a leader,
    because the host moves into the group that meets there."""
    me = _me(db, person)
    if me.status not in ("pending", *MEMBERS):
        raise ApiError(403, "status_not_allowed", "A home group leader does not offer their home")
    offer = new_home(me, body)
    db.add(offer)
    db.flush()
    settle_host_status(db, me)
    _tell_admin(db, me.church_id, HOME_VOLUNTEERED, me)
    _commit(db)
    return _home_view(db, offer)


def new_home(person: Person, body: HomeOfferIn) -> HomeOffer:
    """A home offer for the person (also used when joining). The caller adds and commits it."""
    offer = HomeOffer(
        host_id=person.id,
        church_id=person.church_id,
        location=body.location,
        area=body.area,
        capacity=body.capacity,
    )
    set_meeting(offer, body.slot)
    return offer


def _my_home(db: Session, me: Person, offer_id: uuid.UUID) -> HomeOffer:
    offer = db.get(HomeOffer, offer_id, with_for_update=True)
    if offer is None or offer.host_id != me.id or offer.withdrawn_at is not None:
        raise ApiError(404, "not_found", "There is no such home offer")
    return offer


def change_home(
    db: Session, person: Person, offer_id: uuid.UUID, body: HomeOfferIn
) -> HomeOfferOut:
    """Change a home offer that no group meets in yet (once one does, its leader sets its
    details)."""
    me = _me(db, person)
    offer = _my_home(db, me, offer_id)
    if offer.group_id is not None:
        raise ApiError(409, "home_in_use", "A group meets here: its leader changes its details")
    offer.location = body.location
    offer.area = body.area
    offer.capacity = body.capacity
    set_meeting(offer, body.slot)
    _commit(db)
    return _home_view(db, offer)


def withdraw_home(db: Session, person: Person, offer_id: uuid.UUID) -> None:
    """Withdraw a home offer. If a group meets there, you stop hosting it: it keeps its details
    and the church's ADMIN is told, so they can find it a new home."""
    me = _me(db, person)
    offer = _my_home(db, me, offer_id)
    now = datetime.now(UTC)
    group = db.get(HomeGroup, offer.group_id, with_for_update=True) if offer.group_id else None
    if group is not None and group.closed_at is None and group.host_id == me.id:
        from app.services.hosting import stop_hosting

        stop_hosting(db, group, me, now)
    offer.withdrawn_at = now
    db.flush()
    settle_host_status(db, me)
    _commit(db)


def _church_of(db: Session, admin: Person) -> uuid.UUID:
    if not appoints_leaders_in(admin, admin.church_id):
        raise ApiError(403, "forbidden", "Only the ADMIN of the church pairs its volunteers")
    return admin.church_id


def _fits(home: Meeting, free: list[Meeting]) -> bool:
    return any(s.day == home.day and s.starts <= home.starts and s.ends >= home.ends for s in free)


def board(db: Session, admin: Person) -> VolunteerBoard:
    """The open offers of the ADMIN's church: the leaders, and for each home not in use the
    leaders free at its time."""
    church_id = _church_of(db, admin)
    leaders = [
        offer
        for offer, person in db.execute(
            select(LeaderOffer, Person)
            .join(Person, Person.id == LeaderOffer.person_id)
            .where(
                LeaderOffer.church_id == church_id,
                LeaderOffer.closed_at.is_(None),
                Person.closed_at.is_(None),
                Person.status.in_(MEMBERS),
            )
            .order_by(LeaderOffer.created_at)
        ).all()
        if person is not None
    ]
    free = {offer.id: (offer.person_id, _slots(db, offer)) for offer in leaders}
    homes = db.scalars(
        select(HomeOffer)
        .join(Person, Person.id == HomeOffer.host_id)
        .where(
            HomeOffer.church_id == church_id,
            HomeOffer.group_id.is_(None),
            HomeOffer.withdrawn_at.is_(None),
            Person.closed_at.is_(None),
            Person.status != "revoked",
        )
        .order_by(HomeOffer.created_at)
    ).all()
    out = []
    for home in homes:
        slot = _slot(home)
        out.append(
            HomeWithLeaders(
                home=_home_view(db, home),
                leader_offer_ids=[
                    offer_id
                    for offer_id, (person_id, slots) in free.items()
                    if person_id != home.host_id and _fits(slot, slots)
                ],
            )
        )
    return VolunteerBoard(leaders=[_leader_view(db, o) for o in leaders], homes=out)


def _name_taken(db: Session, church_id: uuid.UUID, name: str) -> bool:
    return (
        db.scalar(
            select(HomeGroup.id).where(
                HomeGroup.church_id == church_id,
                HomeGroup.closed_at.is_(None),
                func.lower(HomeGroup.name) == name.lower(),
            )
        )
        is not None
    )


def pair(db: Session, admin: Person, body: Pairing) -> HomeGroup:
    """Start a home group from a volunteer leader and a volunteer home, in one step."""
    church_id = _church_of(db, admin)
    leader_offer = db.get(LeaderOffer, body.leader_offer_id)
    home = db.get(HomeOffer, body.home_offer_id)
    if (
        leader_offer is None
        or home is None
        or leader_offer.church_id != church_id
        or home.church_id != church_id
    ):
        raise ApiError(404, "not_found", "There is no such offer in your church")
    people = lock_people(db, [admin.id, leader_offer.person_id, home.host_id])
    me = people.get(admin.id)
    leader = people.get(leader_offer.person_id)
    host = people.get(home.host_id)
    db.refresh(leader_offer, with_for_update=True)
    db.refresh(home, with_for_update=True)
    if me is None or not appoints_leaders_in(me, church_id):
        raise ApiError(403, "forbidden", "Only the ADMIN of the church pairs its volunteers")
    if (
        leader_offer.closed_at is not None
        or home.group_id is not None
        or home.withdrawn_at is not None
    ):
        raise ApiError(409, "offer_closed", "This offer is no longer open. Reload.")
    if leader is None or leader.closed_at is not None or leader.status not in MEMBERS:
        raise ApiError(409, "leader_unavailable", "The leader can no longer lead a group")
    if host is None or host.closed_at is not None or host.status not in MEMBERS:
        raise ApiError(
            409, "host_not_admitted", "The host must be an admitted member of the church"
        )
    if leader.id == host.id:
        raise ApiError(422, "invalid_choice", "The leader and the host are different people")
    slot = _slot(home)
    if not _fits(slot, _slots(db, leader_offer)):
        raise ApiError(409, "not_free", "The leader is not free when this home is offered")
    church = db.get(Church, church_id)
    if church is None or church.closed_at is not None:
        raise ApiError(409, "church_closed", "This church is closed")
    if _name_taken(db, church_id, body.group_name):
        raise ApiError(409, "group_name_taken", "A home group with this name already exists")
    if home.capacity < 2:
        raise ApiError(409, "group_full", "The home must hold at least its leader and its host")
    group = HomeGroup(
        church_id=church_id,
        name=body.group_name,
        leader_id=leader.id,
        location=home.location,
        area=home.area,
        capacity=home.capacity,
        host_id=host.id,
    )
    set_meeting(group, slot)
    db.add(group)
    db.flush()
    now = datetime.now(UTC)
    previous = leader.status
    leader.home_group_id = group.id
    leader.status = "verifier"
    leader.status_set_by_id = me.id
    db.add(
        StatusChange(
            person_id=leader.id,
            from_status=previous,
            to_status="verifier",
            changed_by_id=me.id,
            kind="appoint",
            at=now,
        )
    )
    host.home_group_id = group.id
    home.group_id = group.id
    leader_offer.closed_at = now
    leader_offer.group_id = group.id
    db.add(Notification(person_id=leader.id, kind=LEADER_APPOINTED, subject_id=me.id))
    db.add(Notification(person_id=host.id, kind=HOME_PAIRED, subject_id=leader.id))
    db.flush()
    settle_host_status(db, host)
    _commit(db)
    return group
