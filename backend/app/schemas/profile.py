"""Patient profile schemas."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.calendar_day import today
from app.schemas.common import GoalPreference, OnboardingStep, normalize_goal


class ProfileUpdateRequest(BaseModel):
    """Editable patient profile fields. Forbidden: user_id, onboarding_status, etc."""

    model_config = ConfigDict(extra="forbid")

    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    date_of_birth: date | None = None
    age_years: int | None = Field(default=None, strict=True, ge=10, le=120)
    height_cm: Decimal | None = Field(default=None, ge=Decimal("90"), le=Decimal("240"))
    weight_kg: Decimal | None = Field(default=None, ge=Decimal("25"), le=Decimal("250"))
    timezone: str | None = Field(default=None, min_length=1, max_length=80)
    goal_preference: str | None = None
    onboarding_step: OnboardingStep | None = None

    @field_validator("display_name", "timezone", mode="before")
    @classmethod
    def _trim_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not isinstance(value, str):
            raise ValueError("Expected text.")
        trimmed = value.strip()
        return trimmed or None

    @field_validator("date_of_birth")
    @classmethod
    def _dob_bounds(cls, value: date | None) -> date | None:
        if value is None:
            return None
        if value < date(1900, 1, 1) or value > today():
            raise ValueError("date_of_birth must be between 1900-01-01 and today.")
        return value

    @field_validator("goal_preference", mode="before")
    @classmethod
    def _validate_goal(cls, value: str | None) -> GoalPreference | None:
        return normalize_goal(value)

    @model_validator(mode="after")
    def _exclusive_age_or_dob(self) -> ProfileUpdateRequest:
        if self.date_of_birth is not None and self.age_years is not None:
            raise ValueError(
                "Provide either date_of_birth or age_years, not both. Never fabricate DOB from age."
            )
        return self


class ProfileResponse(BaseModel):
    user_id: UUID
    display_name: str | None = None
    date_of_birth: date | None = None
    age_years: int | None = None
    height_cm: float | None = None
    weight_kg: float | None = None
    timezone: str | None = None
    onboarding_status: str = "not_started"
    onboarding_step: str | None = None
    onboarding_version: str = "v1"
    onboarding_completed_at: datetime | None = None
    goal_preference: GoalPreference | None = None
    created_at: datetime | None = None
    updated_at: datetime | None = None


class MeResponse(BaseModel):
    user_id: UUID
    email: str | None = None
    role: str = "authenticated"
    onboarding_status: str = "not_started"
    onboarding_step: str | None = None
    goal_preference: GoalPreference | None = None
    profile_exists: bool = False
