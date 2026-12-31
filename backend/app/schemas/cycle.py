"""Menstrual cycle record schemas."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.core.calendar_day import today
from app.schemas.common import CycleFlowLevel, CycleSource, normalize_cycle_flow


class CycleCreateRequest(BaseModel):
    """Record a patient-reported menstrual cycle event (never estimates/predicts)."""

    model_config = ConfigDict(extra="forbid")

    start_date: date
    end_date: date | None = None
    flow: str | None = None
    source: CycleSource = "patient_reported"
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("flow", mode="before")
    @classmethod
    def _validate_flow(cls, value: str | None) -> CycleFlowLevel | None:
        return normalize_cycle_flow(value)

    @field_validator("start_date")
    @classmethod
    def _start_date_bounds(cls, value: date) -> date:
        if value < date(1900, 1, 1) or value > today():
            raise ValueError("start_date must be between 1900-01-01 and today.")
        return value

    @model_validator(mode="after")
    def _validate_range(self) -> CycleCreateRequest:
        if self.end_date is not None and self.end_date > today():
            raise ValueError("End date cannot be in the future.")
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("end_date cannot be earlier than start_date.")
        return self


class CycleResponse(BaseModel):
    id: UUID
    start_date: date
    end_date: date | None = None
    flow: CycleFlowLevel | None = None
    source: CycleSource
    notes: str | None = None
    created_at: datetime
    updated_at: datetime | None = None
