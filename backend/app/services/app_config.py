"""What the apps need to know before anyone logs in: the installation's words and app versions."""

import json
from functools import lru_cache
from pathlib import Path

from app.core.config import Settings
from app.schemas.app_config import AppConfig, AppVersions, Homepage, Terminology

DEFAULT_PROFILE = "default"
PROFILES_FILE = Path(__file__).resolve().parents[1] / "core" / "terminology_profiles.json"


# The home page's title and blurb from initial.json, set when the API starts (None: the defaults).
_homepage: Homepage | None = None


def set_homepage(homepage: Homepage | None) -> None:
    global _homepage
    _homepage = homepage


# The line at the top of Join, from `purpose` in initial.json (None: the apps' own words).
_purpose: str | None = None


def set_purpose(purpose: str | None) -> None:
    global _purpose
    _purpose = purpose


# The opening line of the Trust model, from `mission-statement` in initial.json (None: the apps'
# own words).
_mission_statement: str | None = None


def set_mission_statement(statement: str | None) -> None:
    global _mission_statement
    _mission_statement = statement


# The one currency of every price in Skills, from `currency` in initial.json (AED without a file).
DEFAULT_CURRENCY = "AED"
_currency: str = DEFAULT_CURRENCY


def set_currency(code: str | None) -> None:
    global _currency
    _currency = code or DEFAULT_CURRENCY


def currency() -> str:
    return _currency


# Words from `labels` in initial.json, set when the API starts: they replace the profile's.
_labels: dict[str, str] = {}


def set_labels(labels: dict[str, str]) -> None:
    global _labels
    _labels = dict(labels)


@lru_cache
def load_profiles() -> dict[str, dict[str, str]]:
    """The word profiles. Same content as frontend/src/terminology/profiles.json (a test checks)."""
    with PROFILES_FILE.open(encoding="utf-8") as handle:
        profiles: dict[str, dict[str, str]] = json.load(handle)
    return profiles


def build_app_config(settings: Settings) -> AppConfig:
    """Words for the active profile; an unknown name falls back to `default`, like the web."""
    profiles = load_profiles()
    name = (
        settings.terminology_profile
        if settings.terminology_profile in profiles
        else DEFAULT_PROFILE
    )
    return AppConfig(
        terminology=Terminology(profile=name, terms={**profiles[name], **_labels}),
        app=AppVersions(
            min_version=settings.app_min_version,
            latest_version=settings.app_latest_version,
        ),
        homepage=_homepage,
        purpose=_purpose,
        mission_statement=_mission_statement,
        currency=_currency,
    )
