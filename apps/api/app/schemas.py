"""Pydantic request/response contracts.

Field names are snake_case in Python and camelCase on the wire, matching the
existing browser types. FastAPI's OpenAPI document therefore describes the
same shape the frontend actually sends.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated, Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

CamelModelConfig = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class CamelModel(BaseModel):
    model_config = CamelModelConfig


class HealthOut(CamelModel):
    status: Literal["ok"]
    database: Literal["ok"]


def _normalise(email: str) -> str:
    return email.strip().lower()


class LoginRequest(CamelModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=1, max_length=256)

    @field_validator("email")
    @classmethod
    def normalise_email(cls, value: str) -> str:
        return _normalise(value)


class RegisterRequest(CamelModel):
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=256)
    display_name: str | None = Field(default=None, min_length=1, max_length=120)

    @field_validator("email")
    @classmethod
    def normalise_email(cls, value: str) -> str:
        return _normalise(value)


class UpdateMeRequest(CamelModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    email: str | None = Field(default=None, min_length=3, max_length=320)
    current_password: str | None = Field(default=None, max_length=256)
    new_password: str | None = Field(default=None, min_length=8, max_length=256)

    @field_validator("email")
    @classmethod
    def normalise_email(cls, value: str | None) -> str | None:
        return _normalise(value) if value is not None else None


class AdminOut(CamelModel):
    """The signed-in account. Named for the original admin-only API and kept
    on the wire as `admin` so existing clients keep working."""

    id: UUID | None = None
    email: str
    display_name: str
    is_admin: bool = False


class LoginOut(CamelModel):
    admin: AdminOut
    expires_at: datetime


class AdminUserOut(CamelModel):
    id: UUID
    email: str
    display_name: str
    is_admin: bool
    is_active: bool
    created_at: datetime | None = None
    last_login_at: datetime | None = None


class AdminUserList(CamelModel):
    items: list[AdminUserOut]


class GrantAdminRequest(CamelModel):
    email: str = Field(min_length=3, max_length=320)
    display_name: str | None = Field(default=None, min_length=1, max_length=120)

    @field_validator("email")
    @classmethod
    def normalise_email(cls, value: str) -> str:
        return _normalise(value)


class GrantAdminOut(CamelModel):
    user: AdminUserOut
    created: bool
    # Set only when the grant created the account: a one-time password the
    # granting admin hands over. Never returned again.
    temporary_password: str | None = None


class PatchUserRequest(CamelModel):
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    is_admin: bool | None = None
    is_active: bool | None = None


class SavedRunUpsert(CamelModel):
    record: dict[str, Any]


class SavedRunOut(CamelModel):
    run_id: str
    record: dict[str, Any]
    updated_at: datetime | None = None


class SavedRunList(CamelModel):
    items: list[SavedRunOut]


class ContentEnvelope(CamelModel):
    id: UUID
    version: int
    status: Literal["draft", "published"]
    document: dict[str, Any]
    note: str | None = None
    created_at: datetime
    updated_at: datetime
    published_at: datetime | None = None
    created_by: str | None = None


class ContentState(CamelModel):
    published: ContentEnvelope | None = None
    draft: ContentEnvelope | None = None


class ContentVersionSummary(CamelModel):
    id: UUID
    version: int
    status: Literal["draft", "published"]
    note: str | None = None
    created_at: datetime
    updated_at: datetime
    published_at: datetime | None = None
    created_by: str | None = None


class ContentVersionList(CamelModel):
    items: list[ContentVersionSummary]
    total: int


class DraftSaveRequest(CamelModel):
    document: dict[str, Any]
    note: str | None = Field(default=None, max_length=500)


class PublishRequest(CamelModel):
    document: dict[str, Any]
    note: str | None = Field(default=None, max_length=500)


class RestoreRequest(CamelModel):
    note: str | None = Field(default=None, max_length=500)


FeedbackAnswer = Annotated[int, Field(strict=True, ge=1, le=5)]


class FeedbackCreate(CamelModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
    )

    answers: dict[str, FeedbackAnswer]
    comments: str | None = Field(default=None, max_length=4_000)
    participant_id: str | None = Field(default=None, max_length=64)
    app_version: str | None = Field(default=None, max_length=32)
    content_version: int | None = Field(default=None, ge=1)
    # Accepted for compatibility with the existing browser payload, but the
    # server recomputes the score from the answers and ignores this value.
    score: float | None = Field(default=None, ge=0, le=100)
    submitted_at: datetime | None = None

    @field_validator("answers")
    @classmethod
    def require_all_ten_items(cls, value: dict[str, int]) -> dict[str, int]:
        expected = {str(number) for number in range(1, 11)}
        actual = set(value)
        if actual != expected:
            missing = sorted(expected - actual, key=int)
            extra = sorted(actual - expected)
            parts: list[str] = []
            if missing:
                parts.append(f"missing items {', '.join(missing)}")
            if extra:
                parts.append(f"unexpected items {', '.join(extra)}")
            raise ValueError(f"A complete SUS response is required ({'; '.join(parts)}).")
        return value


class FeedbackOut(CamelModel):
    id: UUID
    submitted_at: datetime
    answers: dict[str, int]
    score: float
    comments: str | None = None
    participant_id: str | None = None
    app_version: str | None = None
    content_version: int | None = None


class SusSummary(CamelModel):
    participants: int
    mean: float
    median: float
    min: float
    max: float
    standard_deviation: float
    confidence95: float
    interpretation: Literal["Excellent", "Good", "OK", "Poor", "Awful"]
    grade: Literal["A", "B", "C", "D", "F"]
    meets_target: bool


class FeedbackList(CamelModel):
    items: list[FeedbackOut]
    total: int
    summary: SusSummary | None = None


class DeleteResult(CamelModel):
    deleted: int


class ActivityOut(CamelModel):
    id: UUID
    at: datetime
    action: str
    detail: dict[str, Any]
    actor: str | None = None


class ActivityList(CamelModel):
    items: list[ActivityOut]


class AdminStats(CamelModel):
    published_version: int | None = None
    published_at: datetime | None = None
    has_draft: bool = False
    draft_version: int | None = None
    content_versions: int = 0
    feedback_count: int = 0
    feedback_mean: float | None = None
    last_activity_at: datetime | None = None
