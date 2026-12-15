"""Volunteer leaders and volunteer homes, paired by the church's ADMIN into new home groups
(docs/verification.md, "Volunteers"; decision D-57).

Any PROVIDER who leads no group can offer to lead (a searcher need not have a testimony, D-66),
saying when they are free and how far they will travel. Anyone can offer their home (an applicant
when joining), on some weekdays within a window of time (D-58). The ADMIN (the OWNER in their own
church) pairs a leader with a home on one of its days: in one step the group is created with the
home's details, meeting when both are free, the leader moves in as its VERIFIER and the host moves
in as a member. Keeping hosting in step with everything else is `hosting.py`'s."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Church, HomeGroup, Person
from app.models.meeting import DAYS
from app.models.trust import Notification, StatusChange
from app.models.volunteers import HomeOffer, LeaderOffer, LeaderOfferSlot
from app.schemas.church import IdName
from app.schemas.meeting import Meeting, set_meeting
from app.schemas.pin import km_between, pin_of, set_pin
from app.schemas.volunteers import (
    GroupPin,
    HomeOfferIn,
    HomeOfferOut,
    HomeWithLeaders,
    LeaderMatch,
    LeaderOfferIn,
    LeaderOfferOut,
    MyVolunteering,
    Pairing,
    TimeWindow,
    VolunteerBoard,
)
from app.services.hosting import settle_host_status
from app.services.locks import lock_people
from app.services.permissions import appoints_leaders_in
from app.services.succession import LEADER_APPOINTED

LEADER_VOLUNTEERED = "leader_volunteered"  # to the ADMIN: a member offers to lead (subject: them)
HOME_VOLUNTEERED = "home_volunteered"  # to the ADMIN: someone offers their home (subject: them)
HOME_PAIRED = "home_paired"  # to the host: a group now meets in their home (subject: its leader)

MEMBERS = ("searcher", "provider")  # who can host: admitted, leading no group


def _may_lead(person: Person) -> bool:
    """Who can offer to lead: a PROVIDER, or a Christian searcher, who therefore leads no group.
    Any other searcher need not have a testimony (D-66, D-67)."""
    return person.status == "provider" or (
        person.status == "searcher" and person.testimony_confirmed
    )


# The same, as a condition of a query.
_MAY_LEAD = or_(
    Person.status == "provider",
    and_(Person.status == "searcher", Person.testimony_confirmed.is_(True)),
)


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
        pin=pin_of(offer),
    )


def week_order(days: list[str]) -> list[str]:
    return [d for d in DAYS if d in days]


def overlaps(home: HomeOffer, free: list[Meeting]) -> list[Meeting]:
    """For each of the home's days on which the leader is free inside its window, the longest
    meeting both allow: the meeting the group starts with if paired on that day."""
    best: dict[str, Meeting] = {}
    for slot in free:
        if slot.day not in home.days:
            continue
        starts = max(slot.starts, home.free_starts)
        ends = min(slot.ends, home.free_ends)
        if ends <= starts:
            continue
        meeting = Meeting(day=slot.day, starts=starts, ends=ends)
        old = best.get(slot.day)
        if old is None or _minutes(meeting) > _minutes(old):
            best[slot.day] = meeting
    return [best[d] for d in DAYS if d in best]


def _minutes(m: Meeting) -> int:
    return (m.ends.hour * 60 + m.ends.minute) - (m.starts.hour * 60 + m.starts.minute)


def fits_home(home: HomeOffer, meeting: Meeting) -> bool:
    """A meeting on one of the home's days, inside its window (invariant 9)."""
    return (
        meeting.day in home.days
        and meeting.starts >= home.free_starts
        and meeting.ends <= home.free_ends
    )


def _home_view(db: Session, offer: HomeOffer) -> HomeOfferOut:
    host = db.get(Person, offer.host_id)
    group = db.get(HomeGroup, offer.group_id) if offer.group_id else None
    return HomeOfferOut(
        id=offer.id,
        host=IdName(id=offer.host_id, name=_name(host)),
        host_admitted=host is not None and host.status in MEMBERS,
        location=offer.location,
        pin=pin_of(offer),
        area=offer.area,
        days=week_order(offer.days),
        window=TimeWindow(starts=offer.free_starts, ends=offer.free_ends),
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
    """Open (or change) your offer to lead a home group. Only a PROVIDER or a Christian searcher,
    who therefore leads no group: any other searcher need not have a testimony (D-66, D-67)."""
    me = _me(db, person)
    if not _may_lead(me):
        raise ApiError(
            403,
            "status_not_allowed",
            "Only a provider or a Christian searcher who leads no home group offers to lead",
        )
    offer = _open_leader_offer(db, me.id)
    new = offer is None
    if offer is None:
        offer = LeaderOffer(person_id=me.id, church_id=me.church_id, area="", travel_km=1)
        db.add(offer)
    offer.area = body.area
    offer.travel_km = body.travel_km
    set_pin(offer, body.pin)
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
    """Offer your home, on some weekdays within a window of time. An applicant, a SEARCHER or a
    PROVIDER; not a leader, because the host moves into the group that meets there."""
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
    set_pin(offer, body.pin)
    _set_when(offer, body)
    return offer


def _set_when(offer: HomeOffer, body: HomeOfferIn) -> None:
    offer.days = week_order(list(body.days))
    offer.free_starts = body.window.starts
    offer.free_ends = body.window.ends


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
    set_pin(offer, body.pin)
    offer.area = body.area
    offer.capacity = body.capacity
    _set_when(offer, body)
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


def board(db: Session, admin: Person) -> VolunteerBoard:
    """The open offers of the ADMIN's church: the leaders, and for each home not in use the
    leaders free on one of its days inside its window."""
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
                _MAY_LEAD,
            )
            .order_by(LeaderOffer.created_at)
        ).all()
        if person is not None
    ]
    free = {offer.id: (offer.person_id, _slots(db, offer), pin_of(offer)) for offer in leaders}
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
        matches = []
        at = pin_of(home)
        for offer_id, (person_id, slots, lives) in free.items():
            meetings = overlaps(home, slots) if person_id != home.host_id else []
            if meetings:
                km = km_between(at, lives) if at and lives else None
                matches.append(LeaderMatch(leader_offer_id=offer_id, meetings=meetings, km=km))
        # Nearest first; leaders with no distance keep their order, after them (D-59).
        matches.sort(key=lambda m: (m.km is None, m.km or 0))
        out.append(HomeWithLeaders(home=_home_view(db, home), leaders=matches))
    groups = [
        GroupPin(id=g.id, name=g.name, area=g.area, pin=pin)
        for g in db.scalars(
            select(HomeGroup)
            .where(HomeGroup.church_id == church_id, HomeGroup.closed_at.is_(None))
            .order_by(HomeGroup.name)
        )
        if (pin := pin_of(g)) is not None
    ]
    return VolunteerBoard(leaders=[_leader_view(db, o) for o in leaders], homes=out, groups=groups)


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
    if (
        leader is None
        or leader.closed_at is not None
        or not _may_lead(leader)
        or leader.church_id != church_id
    ):
        raise ApiError(409, "leader_unavailable", "The leader can no longer lead a group")
    if (
        host is None
        or host.closed_at is not None
        or host.status not in MEMBERS
        or host.church_id != church_id
    ):
        raise ApiError(
            409, "host_not_admitted", "The host must be an admitted member of the church"
        )
    if leader.id == host.id:
        raise ApiError(422, "invalid_choice", "The leader and the host are different people")
    meeting = next((m for m in overlaps(home, _slots(db, leader_offer)) if m.day == body.day), None)
    if meeting is None:
        raise ApiError(409, "not_free", "The leader is not free on that day while this home is")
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
        pin_lat=home.pin_lat,
        pin_lng=home.pin_lng,
        area=home.area,
        capacity=home.capacity,
        host_id=host.id,
    )
    # It starts meeting for the whole overlap; its leader narrows it (D-58).
    set_meeting(group, meeting)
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
