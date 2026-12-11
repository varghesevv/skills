from functools import lru_cache
from typing import Literal

from pydantic import (
    Field,
    SecretStr,
    ValidationError,
    ValidationInfo,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, SettingsConfigDict
from sqlalchemy.engine import make_url

from app.core.logging_config import register_secret

# Environments where secrets must be strong. "local" and "ci" accept anything non-empty.
STRICT_ENVIRONMENTS = frozenset({"demo", "prod"})
MIN_STRICT_SECRET_LENGTH = 16
MIN_STRICT_JWT_SECRET_LENGTH = 32
WEAK_SECRETS = frozenset(
    {"password", "postgres", "changeme", "admin", "secret", "skills", "123456", "123456789"}
)


VERSION_PATTERN = r"^\d{1,5}\.\d{1,5}\.\d{1,5}$"  # X.Y.Z, as in the app's pubspec version


def _version_tuple(version: str) -> tuple[int, ...]:
    return tuple(int(part) for part in version.split("."))


class ConfigError(RuntimeError):
    """A setting is missing or invalid. The message names variables, never values."""


class SecretsError(ConfigError):
    """A secret is missing or too weak. The message never contains the secret itself."""


class Settings(BaseSettings):
    """Application settings, read from environment variables (and .env locally).

    Secrets are SecretStr so they print as ********** in repr(), logs and error messages.
    There are deliberately no default values: every setting must be set in the environment
    (for local development the defaults live in .env.example and are copied to .env by `make env`),
    so a missing value stops the application at startup instead of silently using a guess.
    """

    # hide_input_in_errors keeps secret values out of pydantic validation error messages.
    # ".env" in the backend folder, or the repository-level one when running from backend/.
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"), extra="ignore", hide_input_in_errors=True
    )

    environment: Literal["local", "ci", "demo", "prod"]
    database_url: SecretStr | None = None  # required by the API; checked by require_database_url()
    cors_origins: str
    report_timezone: str
    reports_output_dir: str  # where generated report files are written
    frontend_base_url: str  # used to build password reset links
    access_token_minutes: int
    refresh_token_days: int
    reset_token_minutes: int
    login_max_failures: int  # failed logins allowed per email and IP ...
    login_window_minutes: int  # ... within this many minutes
    # Mobile number reveals allowed per work host per hour and per 24 hours. These two are the
    # only settings with defaults, because the limits are a safety net, not a deployment choice.
    reveal_max_per_hour: int = Field(default=10, ge=1)
    reveal_max_per_day: int = Field(default=20, ge=1)
    # Test builds of the mobile app (GET /api/v1/app/downloads). An empty folder means the feature
    # is off and the list is empty. The folder is mounted read-only into the API container.
    downloads_dir: str = ""
    download_max_per_hour: int = Field(default=20, ge=1)  # downloads per person per hour
    # The list of churches and home groups is public (the sign-up screen has no account yet).
    public_list_max_per_minute: int = Field(default=60, ge=1)  # requests per IP per minute
    # Sign-up and invitation links (docs/specification/07-non-functional.md, abuse limits).
    signup_max_per_hour: int = Field(default=10, ge=1)  # sign-ups per IP per hour
    link_lookup_max_per_hour: int = Field(default=30, ge=1)  # link lookups per IP per hour
    invitation_link_days: int = Field(default=30, ge=1)  # life of a home group invitation link
    vouch_link_days: int = Field(default=30, ge=1)  # life of a vouch link
    admin_invitation_days: int = Field(default=14, ge=1)  # life of an invitation to be an ADMIN
    vouch_max_per_day: int = Field(default=20, ge=1)  # vouches per person per day
    # Chat limits (ADR-0014): safety nets like the reveal limits, so they have defaults.
    chat_max_new_conversations_per_day: int = Field(default=10, ge=1)  # per person who starts
    chat_max_messages_per_minute: int = Field(default=20, ge=1)  # per person
    chat_max_sockets_per_person: int = Field(default=5, ge=1)  # open sockets in one process
    chat_push_delay_seconds: int = Field(default=3, ge=0)  # wait before a push is sent
    chat_max_devices_per_person: int = Field(default=10, ge=1)  # push addresses kept per person
    chat_push_keep_days: int = Field(default=7, ge=1)  # finished outbox rows are deleted after
    # Push (S8.5). Off until the owner has a Firebase project; the key file is a secret and comes
    # from the environment only (ADR-0011).
    push_enabled: bool = False
    fcm_service_account_json: SecretStr | None = None
    # Public app configuration (GET /api/v1/app/config). Not secrets, and safe defaults: the
    # default word profile, and no minimum version (every app version is accepted).
    terminology_profile: str = "default"
    app_min_version: str = Field(default="0.0.0", pattern=VERSION_PATTERN)
    app_latest_version: str = Field(default="0.0.0", pattern=VERSION_PATTERN)
    jwt_secret: SecretStr | None = None  # required by the API; checked by require_jwt_secret()
    demo_user_password: SecretStr | None = None  # only used by `python -m app.cli seed-demo`
    # The initial config (story S100), read when the API starts: empty = none. A path to a file
    # that does not exist is no initial config either. See app/services/initial_config.py.
    initial_config_path: str = ""
    # A database with no tables gets them when the API starts (app/services/database_setup.py).
    # One that has tables is never migrated here. The tests turn this off.
    create_tables_at_startup: bool = True
    # How long the set-your-password links written at setup work (story S100).
    setup_link_days: int = Field(default=7, ge=1, le=30)

    @field_validator("reveal_max_per_day")
    @classmethod
    def _daily_reveals_cover_hourly(cls, daily: int, info: ValidationInfo) -> int:
        hourly = info.data.get("reveal_max_per_hour")
        if hourly is not None and daily < hourly:
            raise ValueError("REVEAL_MAX_PER_DAY must not be lower than REVEAL_MAX_PER_HOUR")
        return daily

    @model_validator(mode="after")
    def _minimum_version_not_above_latest(self) -> "Settings":
        """A minimum above the latest version would lock every app on the update screen."""
        if _version_tuple(self.app_min_version) > _version_tuple(self.app_latest_version):
            raise ValueError("APP_MIN_VERSION must not be higher than APP_LATEST_VERSION")
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def require_database_url(self) -> str:
        if self.database_url is None or not self.database_url.get_secret_value():
            raise RuntimeError("DATABASE_URL is not set")
        return self.database_url.get_secret_value()

    def require_jwt_secret(self) -> str:
        if self.jwt_secret is None or not self.jwt_secret.get_secret_value():
            raise RuntimeError("JWT_SECRET is not set")
        return self.jwt_secret.get_secret_value()

    def secret_values(self) -> list[str]:
        """Every secret value (and the password inside the database URL), for log redaction."""
        values: list[str] = []
        for secret in (self.jwt_secret, self.demo_user_password, self.fcm_service_account_json):
            if secret is not None and secret.get_secret_value():
                values.append(secret.get_secret_value())
        if self.database_url is not None and self.database_url.get_secret_value():
            url = self.database_url.get_secret_value()
            values.append(url)
            try:
                password = make_url(url).password
            except Exception:  # noqa: BLE001 - never include the URL in an error message
                password = None
            if password:
                values.append(password)
        return values


def validate_secrets(settings: Settings) -> None:
    """Fail fast, with a message that never contains the secret, when a secret is unacceptable."""
    if settings.environment not in STRICT_ENVIRONMENTS:
        return
    try:
        url = settings.require_database_url()
        password = make_url(url).password or ""
    except RuntimeError as exc:
        raise SecretsError(str(exc)) from None
    except Exception:  # noqa: BLE001
        raise SecretsError("DATABASE_URL is not a valid database URL") from None
    if password.lower() in WEAK_SECRETS:
        raise SecretsError("The database password is a well-known weak password")
    if len(password) < MIN_STRICT_SECRET_LENGTH:
        raise SecretsError(
            f"The database password must be at least {MIN_STRICT_SECRET_LENGTH} characters long"
        )
    try:
        jwt_secret = settings.require_jwt_secret()
    except RuntimeError as exc:
        raise SecretsError(str(exc)) from None
    if jwt_secret.lower() in WEAK_SECRETS:
        raise SecretsError("The JWT secret is a well-known weak value")
    if len(jwt_secret) < MIN_STRICT_JWT_SECRET_LENGTH:
        raise SecretsError(
            f"The JWT secret must be at least {MIN_STRICT_JWT_SECRET_LENGTH} characters long"
        )


@lru_cache
def get_settings() -> Settings:
    try:
        settings = Settings()  # every value comes from the environment
    except ValidationError as exc:
        names = sorted({str(error["loc"][0]).upper() for error in exc.errors() if error["loc"]})
        # Cross-setting checks (no single field) carry our own message, which names variables only.
        problems = [
            str(error["msg"]).removeprefix("Value error, ")
            for error in exc.errors()
            if not error["loc"]
        ]
        detail = "; ".join([*([", ".join(names)] if names else []), *problems])
        raise ConfigError(f"Missing or invalid environment variables: {detail}") from None
    validate_secrets(settings)
    for value in settings.secret_values():
        register_secret(value)
    return settings
