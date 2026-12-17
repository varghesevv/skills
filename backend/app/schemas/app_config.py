from pydantic import BaseModel


class Terminology(BaseModel):
    profile: str
    # Words and web-address slugs by key, for example `workhost`, `organisation_path`.
    # Stored `user_type` values and API paths never change with the wording.
    terms: dict[str, str]


class AppVersions(BaseModel):
    min_version: str  # apps older than this must ask the person to update
    latest_version: str


class AppConfig(BaseModel):
    terminology: Terminology
    app: AppVersions
    # The heading of the home page and the line at the top of Join, from `purpose` in
    # initial.json; None: the apps' own words.
    purpose: str | None = None
    # Below the purpose on the home page, and the opening line of the Trust model, from
    # `mission-statement` in initial.json; None: the
    # apps' own words.
    mission_statement: str | None = None
    # The one currency of every price (ISO 4217), from initial.json; AED without a file.
    currency: str = "AED"
