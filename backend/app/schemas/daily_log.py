"""Daily symptom log schemas (preserving NULL vs explicit 0 pain)."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.common import (
    BleedingLevel,
    DailyImpact,
    FatigueLevel,
    MedicationTaken,
    SymptomCode,
    normalize_bleeding,
    normalize_daily_impact,
    normalize_fatigue_level,
    normalize_medication_taken,
    normalize_symptoms,
)


class DailyLogUpsertRequest(BaseModel):
    """Upsert one daily entry keyed by authenticated user + local calendar date.

    All health fields are nullable:
      - pelvic_pain=None means skipped/unknown.
      - pelvic_pain=0 means explicitly reported NO pain.
      - symptoms=None means unanswered; symptoms=[] means explicitly no symptoms.
      - fatigue_level accepts canonical lowercase or UI Title Case.
      - fatigue (legacy 0-10 score) is preserved separately and NEVER auto-mapped.
    """

    model_config = ConfigDict(extra="forbid")

    pelvic_pain: int | None = Field(default=None, strict=True, ge=0, le=10)
    bleeding: str | None = None
    fatigue_level: str | None = None
    fatigue: int | None = Field(default=None, strict=True, ge=0, le=10)
    period_started: bool | None = Field(default=None, strict=True)
    symptoms: list[str] | None = None
    symptoms_confirmed: bool | None = Field(default=None, strict=True)
    daily_impact: str | None = None
    medication_taken: str | None = None

    @model_validator(mode="after")
    def _validate_symptom_confirmation(self) -> DailyLogUpsertRequest:
        if self.symptoms_confirmed is False:
            raise ValueError("symptoms_confirmed must be true or null.")
        if self.symptoms_confirmed is True and self.symptoms is None:
            raise ValueError("symptoms_confirmed requires a non-null symptoms list.")
        return self

    @field_validator("bleeding", mode="before")
    @classmethod
    def _validate_bleeding(cls, value: str | None) -> BleedingLevel | None:
        return normalize_bleeding(value)

    @field_validator("fatigue_level", mode="before")
    @classmethod
    def _validate_fatigue_level(cls, value: str | None) -> FatigueLevel | None:
        return normalize_fatigue_level(value)

    @field_validator("daily_impact", mode="before")
    @classmethod
    def _validate_impact(cls, value: str | None) -> DailyImpact | None:
        return normalize_daily_impact(value)

    @field_validator("medication_taken", mode="before")
    @classmethod
    def _validate_medication(cls, value: str | None) -> MedicationTaken | None:
        return normalize_medication_taken(value)

    @field_validator("symptoms", mode="before")
    @classmethod
    def _validate_symptoms(cls, value: list[str] | None) -> list[SymptomCode] | None:
        return normalize_symptoms(value)


class DailyLogResponse(BaseModel):
    id: UUID
    log_date: date
    pelvic_pain: int | None = None
    bleeding: BleedingLevel | None = None
    fatigue_level: FatigueLevel | None = None
    fatigue: int | None = None
    period_started: bool | None = None
    symptoms: list[SymptomCode] | None = None
    symptoms_confirmed: bool | None = None
    daily_impact: DailyImpact | None = None
    medication_taken: MedicationTaken | None = None
    created_at: datetime
    updated_at: datetime | None = None
