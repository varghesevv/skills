"""Signing up, changing the choice while pending, and the home group invitation link.

Rules (docs/verification.md, "Joining"): sign-up is complete once a home group is chosen, or once
the person has asked the leaders of a church to place them (they are then PENDING in the church
with no group until a leader takes them, see `placement`); email and mobile number are unique
among open accounts, revoked ones included; the chosen leader is notified; link tokens are long,
random and stored hashed, and every failure of a link looks the same.
"""

import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import ApiError
from app.core.security import hash_password, hash_token, new_opaque_token
from app.models.church import Church, HomeGroup, Person
from app.models.trust import GroupInvitation, Notification, StatusChange
from app.models.volunteers import HomeOffer
from app.schemas.meeting import meeting_of
from app.schemas.signup import GroupInvitationInfo
from app.schemas.volunteers import HomeOfferIn
from app.services.capacity import ensure_room, group_places_left
from app.services.volunteers import week_order

NEW_APPLICANT = "applicant_new"  # notification kind: a person applied to your home group
NEW_PLACEMENT = "placement_new"  # notification kind: someone in your church asks to be placed


def _account_exists() -> ApiError:
    # One answer for an email and for a mobile number, so it does not say which one matched.
    return ApiError(409, "account_exists", "An account with these details already exists")


def _invalid_choice() -> ApiError:
    return ApiError(422, "invalid_choice", "That home group is not available")


def open_group(
    db: Session, group_id: uuid.UUID, *, joining: bool = False
) -> tuple[HomeGroup, Church] | None:
    """The home group and its church, if both are open.

    Someone who is about to join the group (`joining`) takes a shared lock on its row. The
    foreign key from the person to the group does not conflict with closing the group, so without
    this lock a group could close at the same moment its last member leaves and someone joins.
    Closing a group takes the row for update (`succession.end_leadership`), which waits for the
    joiner or, if it came first, is seen here as a closed group.
    """
    if joining:
        group = db.get(HomeGroup, group_id, with_for_update={"read": True}, populate_existing=True)
    else:
        group = db.get(HomeGroup, group_id)
    if group is None or group.closed_at is not None:
        return None
    church = db.get(Church, group.church_id)
    if church is None or church.closed_at is not None:
        return None
    return group, church


def _notify_leader(db: Session, group: HomeGroup, applicant_id: uuid.UUID) -> None:
    db.add(Notification(person_id=group.leader_id, kind=NEW_APPLICANT, subject_id=applicant_id))


def notify_leaders_of_placement(db: Session, church_id: uuid.UUID, person_id: uuid.UUID) -> None:
    """Tell the leader of every open group in the church that someone asks to be placed. Not the
    ADMIN as such: placing people is the leaders' work (an ADMIN who leads a group is told as its
    leader)."""
    leaders = db.scalars(
        select(HomeGroup.leader_id).where(
            HomeGroup.church_id == church_id, HomeGroup.closed_at.is_(None)
        )
    ).all()
    for leader_id in set(leaders):
        db.add(Notification(person_id=leader_id, kind=NEW_PLACEMENT, subject_id=person_id))


def sign_up(
    db: Session,
    settings: Settings,
    *,
    full_name: str,
    email: str,
    mobile_number: str,
    password: str,
    requested_status: str,
    home_group_id: uuid.UUID | None,
    invitation_token: str | None,
    introduction: str | None = None,
    church_id: uuid.UUID | None = None,
    placement_area: str | None = None,
    home_offer: HomeOfferIn | None = None,
) -> Person:
    # Hash first: a taken address and a free one then cost the same time.
    password_hash = hash_password(password)
    group: HomeGroup | None
    if invitation_token is not None:
        resolved = resolve_group_invitation(db, invitation_token, joining=True)
        if resolved is None:
            raise _invalid_choice()
        group, church = resolved
    elif placement_area is not None:
        # Asking to be placed: the church only. The request model guarantees the church is given.
        found_church = db.get(Church, church_id) if church_id is not None else None
        if found_church is None or found_church.closed_at is not None:
            raise ApiError(422, "invalid_choice", "That church is not available")
        church, group = found_church, None
    else:
        found = open_group(db, home_group_id, joining=True) if home_group_id is not None else None
        if found is None:  # the request model guarantees one of the two ways in
            raise _invalid_choice()
        group, church = found
    taken = db.scalar(
        select(Person.id).where(
            Person.closed_at.is_(None),
            or_(Person.email == email.lower(), Person.mobile_number == mobile_number),
        )
    )
    if taken is not None:
        raise _account_exists()
    if group is not None:
        ensure_room(db, group)
    person = Person(
        id=uuid.uuid4(),
        status="pending",
        church_id=church.id,
        home_group_id=group.id if group is not None else None,
        placement_area=placement_area if group is None else None,
        full_name=full_name,
        email=email.lower(),
        mobile_number=mobile_number,
        password_hash=password_hash,
        requested_status=requested_status,
        introduction=introduction,
    )
    db.add(person)
    db.flush()
    db.add(
        StatusChange(
            person_id=person.id,
            from_status=None,
            to_status="pending",
            changed_by_id=None,
            kind="signup",
        )
    )
    if home_offer is not None:
        offer = HomeOffer(
            host_id=person.id,
            church_id=church.id,
            location=home_offer.location,
            pin_lat=home_offer.pin.lat if home_offer.pin else None,
            pin_lng=home_offer.pin.lng if home_offer.pin else None,
            area=home_offer.area,
            capacity=home_offer.capacity,
            days=week_order(list(home_offer.days)),
            free_starts=home_offer.window.starts,
            free_ends=home_offer.window.ends,
        )
        db.add(offer)
        person.host_status = "pending_host"
    if group is not None:
        _notify_leader(db, group, person.id)
    else:
        notify_leaders_of_placement(db, church.id, person.id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()  # two sign-ups with the same details at once: the database let one win
        raise _account_exists() from None
    return person


def change_application(
    db: Session,
    person: Person,
    *,
    home_group_id: uuid.UUID | None,
    requested_status: str | None,
) -> None:
    """While PENDING: choose another group (even in another church) or another status to apply
    for. Vouches already received stay; a newly chosen leader is notified."""
    # Read the person again and hold the row: if a leader admits them at this moment, the answer
    # is "not pending" instead of moving someone who has just been admitted.
    db.refresh(person, with_for_update=True)
    if person.status != "pending":
        db.rollback()
        raise ApiError(409, "not_pending", "Only a pending application can be changed")
    chosen: tuple[HomeGroup, Church] | None = None
    if home_group_id is not None and home_group_id != person.home_group_id:
        chosen = open_group(db, home_group_id, joining=True)
        if chosen is None:  # nothing has been changed yet
            db.rollback()
            raise _invalid_choice()
    if requested_status is not None:
        person.requested_status = requested_status
    if chosen is not None:
        group, church = chosen
        try:
            ensure_room(db, group)
        except ApiError:
            db.rollback()  # nothing is changed: the choice stays as it was
            raise
        if person.church_id != church.id:
            # A home offered while applying goes with them to the church they now join; left in
            # the old one, its ADMIN could pair it into a group of a church they are not in.
            for offer in db.scalars(
                select(HomeOffer).where(
                    HomeOffer.host_id == person.id,
                    HomeOffer.group_id.is_(None),
                    HomeOffer.withdrawn_at.is_(None),
                )
            ):
                offer.church_id = church.id
        person.church_id = church.id
        person.home_group_id = group.id
        person.placement_area = None  # choosing a group ends any wait to be placed
        _notify_leader(db, group, person.id)
    db.commit()


# ---- group invitation links ---------------------------------------------------------------


def led_group(db: Session, person: Person) -> HomeGroup:
    """The open home group this person leads. An ADMIN or the OWNER may be a member of a group
    without leading it (after handing it on); they have no links of their own to give."""
    group = db.get(HomeGroup, person.home_group_id) if person.home_group_id else None
    if group is None or group.closed_at is not None or group.leader_id != person.id:
        raise ApiError(409, "no_home_group", "You do not lead a home group")
    return group


def create_group_invitation(
    db: Session, settings: Settings, leader: Person
) -> tuple[GroupInvitation, str]:
    """A new link into the home group the leader leads. The token is returned once."""
    group = led_group(db, leader)
    token = new_opaque_token()
    invitation = GroupInvitation(
        home_group_id=group.id,
        created_by_id=leader.id,
        token_hash=hash_token(token),
        expires_at=datetime.now(UTC) + timedelta(days=settings.invitation_link_days),
    )
    db.add(invitation)
    db.commit()
    return invitation, token


def active_invitations(db: Session, leader: Person) -> list[GroupInvitation]:
    group = led_group(db, leader)
    now = datetime.now(UTC)
    return list(
        db.scalars(
            select(GroupInvitation)
            .where(
                GroupInvitation.home_group_id == group.id,
                GroupInvitation.revoked_at.is_(None),
                GroupInvitation.expires_at > now,
            )
            .order_by(GroupInvitation.created_at.desc())
        )
    )


def revoke_invitation(db: Session, leader: Person, invitation_id: uuid.UUID) -> None:
    group = led_group(db, leader)
    invitation = db.get(GroupInvitation, invitation_id)
    if invitation is None or invitation.home_group_id != group.id:
        raise ApiError(404, "not_found", "There is no such link")
    if invitation.revoked_at is None:
        invitation.revoked_at = datetime.now(UTC)
        db.commit()


def resolve_group_invitation(
    db: Session, token: str, *, joining: bool = False
) -> tuple[HomeGroup, Church] | None:
    """The group and church a link leads to, or None for every kind of failure alike: no such
    link, expired, revoked, or the group or church closed since."""
    invitation = db.scalar(
        select(GroupInvitation).where(GroupInvitation.token_hash == hash_token(token))
    )
    if (
        invitation is None
        or invitation.revoked_at is not None
        or invitation.expires_at <= datetime.now(UTC)
    ):
        return None
    return open_group(db, invitation.home_group_id, joining=joining)


def invitation_info(db: Session, token: str) -> GroupInvitationInfo | None:
    resolved = resolve_group_invitation(db, token)
    if resolved is None:
        return None
    group, church = resolved
    leader = db.get(Person, group.leader_id)
    return GroupInvitationInfo(
        church_name=church.name,
        home_group_name=group.name,
        leader_name=(leader.full_name if leader else "") or "",
        area=group.area,
        meeting=meeting_of(group),
        places_left=group_places_left(db, group),
    )
