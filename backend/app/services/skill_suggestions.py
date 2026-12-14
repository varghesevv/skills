"""Suggesting a missing skill (decision D-63).

A provider who cannot find their skill in the shared list suggests it. The suggestion waits for
the OWNER, who manages the list (D-05, D-48): approved, perhaps under a corrected name, it becomes
their skill in place of the one they had (a provider offers one, D-64); declined, it is gone. Either
way the suggestion is deleted and its author is told.
"""

import uuid

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models.church import Person
from app.models.labels import Label, PersonLabel, SkillSuggestion
from app.models.trust import Notification

SKILL_SUGGESTED = "skill_suggested"  # notification kind, to the OWNER: someone suggests a skill
SKILL_APPROVED = "skill_approved"  # to the person who suggested it: it was added and ticked
SKILL_DECLINED = "skill_declined"  # to the person who suggested it: it was not added

# Standard, High, Expert first, as the profile shows them; any other level after, by name.
_LEVEL_ORDER = ("standard", "high", "expert")


def _tidy(name: str) -> str:
    """One space between words, and a capital first letter, as every skill has."""
    words = " ".join(name.split())
    return words[:1].upper() + words[1:]


def _skill_named(db: Session, name: str) -> Label | None:
    return db.scalars(
        select(Label).where(
            Label.label_type == "skill", func.lower(Label.label_name) == name.lower()
        )
    ).first()


def _waiting_named(db: Session, name: str) -> SkillSuggestion | None:
    return db.scalars(
        select(SkillSuggestion).where(func.lower(SkillSuggestion.name) == name.lower())
    ).first()


def _owners(db: Session) -> list[uuid.UUID]:
    return list(
        db.scalars(select(Person.id).where(Person.status == "owner", Person.closed_at.is_(None)))
    )


def suggest(db: Session, person: Person, name: str) -> SkillSuggestion:
    tidy = _tidy(name)
    if not tidy:
        raise ApiError(422, "validation_error", "Give the name of the skill")
    existing = _skill_named(db, tidy)
    if existing is not None:
        raise ApiError(
            409,
            "label_exists",
            "This skill is already in the list"
            if existing.is_active
            else "This skill is not offered at the moment",
        )
    if _waiting_named(db, tidy) is not None:
        raise ApiError(409, "already_suggested", "This skill has already been suggested")
    suggestion = SkillSuggestion(person_id=person.id, name=tidy)
    db.add(suggestion)
    for owner_id in _owners(db):
        db.add(Notification(person_id=owner_id, kind=SKILL_SUGGESTED, subject_id=person.id))
    db.commit()
    return suggestion


def mine(db: Session, person: Person) -> list[SkillSuggestion]:
    return list(
        db.scalars(
            select(SkillSuggestion)
            .where(SkillSuggestion.person_id == person.id)
            .order_by(SkillSuggestion.created_at)
        )
    )


def waiting(db: Session) -> list[tuple[SkillSuggestion, Person]]:
    rows = db.execute(
        select(SkillSuggestion, Person)
        .join(Person, Person.id == SkillSuggestion.person_id)
        .order_by(SkillSuggestion.created_at)
    ).all()
    return [(suggestion, person) for suggestion, person in rows]


def _get(db: Session, suggestion_id: uuid.UUID) -> SkillSuggestion:
    suggestion = db.get(SkillSuggestion, suggestion_id, with_for_update=True)
    if suggestion is None:
        raise ApiError(404, "not_found", "This suggestion has already been decided")
    return suggestion


def _first_level(db: Session) -> Label | None:
    levels = db.scalars(
        select(Label).where(Label.label_type == "skill_level", Label.is_active.is_(True))
    ).all()

    def rank(level: Label) -> tuple[int, str]:
        name = level.label_name.lower()
        return (_LEVEL_ORDER.index(name) if name in _LEVEL_ORDER else len(_LEVEL_ORDER), name)

    return min(levels, key=rank, default=None)


def approve(db: Session, suggestion_id: uuid.UUID, name: str | None) -> Label:
    suggestion = _get(db, suggestion_id)
    tidy = _tidy(name if name is not None else suggestion.name)
    if not tidy:
        raise ApiError(422, "validation_error", "Give the name of the skill")
    skill = _skill_named(db, tidy)
    if skill is None:
        skill = Label(label_name=tidy, label_type="skill")
        db.add(skill)
        db.flush()
    else:
        # Approved under the name of a skill already in the list: that one is ticked instead.
        skill.is_active = True
    author = db.get(Person, suggestion.person_id)
    if author is not None and author.closed_at is None:
        # A provider offers one skill (D-64): the approved one takes the place of the one they had,
        # at the level they had, else the first.
        had = db.scalars(
            select(PersonLabel)
            .join(Label, Label.id == PersonLabel.label_id)
            .where(PersonLabel.person_id == author.id, Label.label_type == "skill")
        ).all()
        level_id = next((p.level_label_id for p in had if p.level_label_id), None)
        if level_id is None:
            level = _first_level(db)
            level_id = level.id if level else None
        for previous in had:
            if previous.label_id != skill.id:
                db.delete(previous)
        if all(previous.label_id != skill.id for previous in had):
            db.flush()
            db.add(PersonLabel(person_id=author.id, label_id=skill.id, level_label_id=level_id))
        db.add(Notification(person_id=author.id, kind=SKILL_APPROVED, subject_id=None))
    db.delete(suggestion)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "label_exists", "This label already exists") from None
    return skill


def decline(db: Session, suggestion_id: uuid.UUID) -> None:
    suggestion = _get(db, suggestion_id)
    author = db.get(Person, suggestion.person_id)
    if author is not None and author.closed_at is None:
        db.add(Notification(person_id=author.id, kind=SKILL_DECLINED, subject_id=None))
    db.delete(suggestion)
    db.commit()


def withdraw(db: Session, person: Person, suggestion_id: uuid.UUID) -> None:
    suggestion = db.get(SkillSuggestion, suggestion_id)
    if suggestion is None or suggestion.person_id != person.id:
        raise ApiError(404, "not_found", "Suggestion not found")
    db.delete(suggestion)
    db.commit()
