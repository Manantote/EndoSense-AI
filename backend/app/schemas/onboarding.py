"""Onboarding draft checkpoint and atomic completion schemas."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import (
    CycleFlowLevel,
    GoalPreference,
    OnboardingDraftStep,
    normalize_cycle_flow,
    normalize_goal,
)


class OnboardingDraftUpsertRequest(BaseModel):
    """Save resumable onboarding progress in PostgreSQL (never browser storage)."""

    model_config = ConfigDict(extra="forbid")

    expected_updated_at: datetime | None = None
    step: OnboardingDraftStep
    questionnaire_version: str = Field(default="v1", min_length=1, max_length=50)
    schema_version: str = Field(default="v1", min_length=1, max_length=50)
    answers: dict[str, Any] = Field(default_factory=dict)
    skipped_question_ids: list[str] = Field(default_factory=list)
    goal_preference: str | None = None

    @field_validator("goal_preference", mode="before")
    @classmethod
    def _validate_goal(cls, value: str | None) -> GoalPreference | None:
        return normalize_goal(value)


class OnboardingDraftResponse(BaseModel):
    exists: bool
    current_step: str | None = None
    questionnaire_version: str | None = None
    schema_version: str | None = None
    answers: dict[str, Any] = Field(default_factory=dict)
    skipped_question_ids: list[str] = Field(default_factory=list)
    goal_preference: GoalPreference | None = None
    updated_at: datetime | None = None


class OnboardingCompleteRequest(BaseModel):
    """Atomic, idempotent final onboarding submission."""

    model_config = ConfigDict(extra="forbid")

    expected_updated_at: datetime | None = None
    idempotency_key: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)
    date_of_birth: date | None = None
    age_years: int | None = Field(default=None, ge=10, le=120)
    height_cm: Decimal | None = Field(default=None, ge=Decimal("90"), le=Decimal("240"))
    weight_kg: Decimal | None = Field(default=None, ge=Decimal("25"), le=Decimal("250"))
    timezone: str | None = Field(default=None, min_length=1, max_length=80)
    goal_preference: str
    questionnaire_version: str = Field(default="v1", min_length=1, max_length=50)
    schema_version: str = Field(default="v1", min_length=1, max_length=50)
    answers: dict[str, Any] = Field(min_length=1)
    skipped_question_ids: list[str] = Field(default_factory=list)
    terms_privacy_accepted: bool
    terms_policy_version: str = Field(default="v1", min_length=1, max_length=50)
    research_consent_decision: Literal["granted", "declined"] | None = None
    research_policy_version: str = Field(default="v1", min_length=1, max_length=50)
    last_period_start_date: date | None = None
    usual_flow: str | None = None

    @field_validator("display_name", "timezone", "idempotency_key", mode="before")
    @classmethod
    def _trim(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return value.strip()

    @field_validator("goal_preference", mode="before")
    @classmethod
    def _validate_goal(cls, value: str) -> GoalPreference:
        result = normalize_goal(value)
        if result is None:
            raise ValueError("goal_preference is required.")
        return result

    @field_validator("usual_flow", mode="before")
    @classmethod
    def _validate_flow(cls, value: str | None) -> CycleFlowLevel | None:
        return normalize_cycle_flow(value)

    @field_validator("date_of_birth")
    @classmethod
    def _dob_bounds(cls, value: date | None) -> date | None:
        if value is None:
            return None
        if value < date(1900, 1, 1) or value > date.today():
            raise ValueError("date_of_birth must be between 1900-01-01 and today.")
        return value

    @field_validator("last_period_start_date")
    @classmethod
    def _last_period_bounds(cls, value: date | None) -> date | None:
        if value is not None and value > date.today():
            raise ValueError("last_period_start_date cannot be in the future.")
        return value

    @model_validator(mode="after")
    def _validate_rules(self) -> OnboardingCompleteRequest:
        if not self.terms_privacy_accepted:
            raise ValueError("Privacy agreement must be accepted to complete onboarding.")
        if self.date_of_birth is not None and self.age_years is not None:
            raise ValueError("Provide either date_of_birth or age_years, not both.")
        return self


class OnboardingCompleteResponse(BaseModel):
    status: str
    onboarding_status: str
    onboarding_completed_at: datetime
    goal_preference: GoalPreference
    questionnaire_id: UUID
    initial_cycle_id: UUID | None = None
    idempotency_key: str
    replayed: bool = False
