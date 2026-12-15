import uuid
from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import current_person
from app.core.db import get_session
from app.models.church import HomeGroup, Person
from app.schemas.church import IdName
from app.schemas.home_groups import (
    AreaChange,
    CapacityChange,
    GroupClose,
    GroupClosed,
    GroupLocation,
    LeaderChange,
    LeaderChanged,
    LocationChange,
    PinChange,
)
from app.schemas.meeting import Meeting, meeting_of
from app.schemas.pin import pin_of
from app.services import closing, group_location, succession
from app.services.capacity import group_places_left
from app.services.communities import community_at
from app.services.succession import end_commit

router = APIRouter(prefix="/home-groups", tags=["home-groups"])

Admin = Annotated[Person, Depends(current_person("admin"))]
Leader = Annotated[Person, Depends(current_person("verifier"))]
Member = Annotated[Person, Depends(current_person("searcher"))]


@router.put("/{group_id}/leader")
def change_leader(
    group_id: uuid.UUID,
    body: LeaderChange,
    admin: Admin,
    db: Annotated[Session, Depends(get_session)],
) -> LeaderChanged:
    """Replace the leader of a home group, or hand on your own, with a successor from its members
    (PENDING or above), in one transaction. The successor becomes a VERIFIER (unless higher); a
    stepping-down VERIFIER stays as a provider or a searcher, set by you, and nobody they admitted
    is flagged. An ADMIN of the group's church or the OWNER; `404` for any other. An ADMIN or the
    OWNER hand on only their own group, and keep their status (`former_leader_status: keep`)."""
    group = succession.replace_leader(
        db, admin, group_id, body.successor_id, body.former_leader_status
    )
    end_commit(db)
    leader = db.get(Person, group.leader_id)
    return LeaderChanged(
        group=IdName(id=group.id, name=group.name),
        leader=IdName(id=group.leader_id, name=(leader.full_name if leader else "") or ""),
    )


@router.post("/{group_id}/close")
def close_group(
    group_id: uuid.UUID,
    body: GroupClose,
    leader: Leader,
    db: Annotated[Session, Depends(get_session)],
) -> GroupClosed:
    """The leader of a home group closes it, being its last member (`409 group_not_empty`
    otherwise), by moving into another open group of the church, in one transaction. A VERIFIER
    becomes a provider or a searcher, recorded as set by the church's ADMIN; an ADMIN or the OWNER
    keeps their status (`former_leader_status: keep`). The group is kept, with the date it closed,
    and links to it and moves into it end. `404` for anyone but its leader."""
    closed, joined = closing.close_group(
        db, leader, group_id, body.move_to_group_id, body.former_leader_status
    )
    closing.commit(db)
    me = db.get(Person, leader.id)
    return GroupClosed(
        closed_group=IdName(id=closed.id, name=closed.name),
        joined_group=IdName(id=joined.id, name=joined.name),
        status=me.status if me else leader.status,
    )


@router.get("/{group_id}/location")
def read_location(
    group_id: uuid.UUID,
    member: Member,
    db: Annotated[Session, Depends(get_session)],
) -> GroupLocation:
    """Where an open home group meets: an address, place name or Google Maps link, or `null`. Its
    members (SEARCHER or above), its leader, the ADMIN of its church and the OWNER; `404` for
    anyone else. `can_edit` says whether the caller may change it."""
    group = group_location.read(db, member, group_id)
    return _details(db, group, can_edit=group_location.can_edit(member, group))


@router.put("/{group_id}/location")
def change_location(
    group_id: uuid.UUID,
    body: LocationChange,
    member: Member,
    db: Annotated[Session, Depends(get_session)],
) -> GroupLocation:
    """Set or clear where a home group meets. Only the group's leader; someone who may only see
    it (a member, the ADMIN of its church, the OWNER) gets `403 status_not_allowed`, anyone else
    `404`."""
    group = group_location.set_location(db, member, group_id, body.location)
    return _details(db, group, can_edit=True)


@router.put("/{group_id}/pin")
def change_pin(
    group_id: uuid.UUID,
    body: PinChange,
    member: Member,
    db: Annotated[Session, Depends(get_session)],
) -> GroupLocation:
    """Set, move or clear where a home group meets on a map (`pin: null` clears it). Seen by the
    same people as its location. Only the group's leader; someone who may only see it gets
    `403 status_not_allowed`, anyone else `404`."""
    group = group_location.set_pin(db, member, group_id, body.pin)
    return _details(db, group, can_edit=True)


@router.put("/{group_id}/area")
def change_area(
    group_id: uuid.UUID,
    body: AreaChange,
    member: Member,
    db: Annotated[Session, Depends(get_session)],
) -> GroupLocation:
    """Set or clear the area a home group meets in, in a few words (up to 120 characters). It is
    public: anyone choosing a group sees it, unlike the location. Only the group's leader; someone
    who may only see it gets `403 status_not_allowed`, anyone else `404`."""
    group = group_location.set_area(db, member, group_id, body.area)
    return _details(db, group, can_edit=True)


@router.put("/{group_id}/meeting")
def change_meeting(
    group_id: uuid.UUID,
    body: Meeting,
    member: Member,
    db: Annotated[Session, Depends(get_session)],
) -> GroupLocation:
    """Set the day of the week the group meets, and when it starts and finishes (the finish after
    the start, the same day). Public: anyone choosing a group sees it. Only the group's leader;
    someone who may only see it gets `403 status_not_allowed`, anyone else `404`."""
    group = group_location.set_meeting(db, member, group_id, body)
    return _details(db, group, can_edit=True)


@router.put("/{group_id}/capacity")
def change_capacity(
    group_id: uuid.UUID,
    body: CapacityChange,
    member: Member,
    db: Annotated[Session, Depends(get_session)],
) -> GroupLocation:
    """Set how many a home group holds (1 to 1000), its leader and applicants included. Only the
    group's leader; someone who may only see it gets `403 status_not_allowed`, anyone else `404`.
    A capacity below the people already in it removes nobody: the group just takes nobody new."""
    group = group_location.set_capacity(db, member, group_id, body.capacity)
    return _details(db, group, can_edit=True)


def _details(db: Session, group: HomeGroup, *, can_edit: bool) -> GroupLocation:
    return GroupLocation(
        location=group.location,
        pin=(pin := pin_of(group)),
        community=community_at(pin),
        area=group.area,
        meeting=meeting_of(group),
        can_edit=can_edit,
        capacity=group.capacity,
        places_left=group_places_left(db, group),
    )
