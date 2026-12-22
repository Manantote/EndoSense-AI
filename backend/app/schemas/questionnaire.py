"""Versioned questionnaire submission schemas."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.common import QuestionnaireKind


class QuestionnaireCreateRequest(BaseModel):
    """Submit an immutable, versioned questionnaire response."""

    model_config = ConfigDict(extra="forbid")

    kind: QuestionnaireKind
    questionnaire_version: str = Field(min_length=1, max_length=50)
    schema_version: str = Field(default="v1", min_length=1, max_length=50)
    period_start: date | None = None
    period_end: date | None = None
    answers: dict[str, Any] = Field(min_length=1)
    skipped_question_ids: list[str] = Field(default_factory=list)
    idempotency_key: str | None = Field(default=None, min_length=1, max_length=128)

    @model_validator(mode="after")
    def _validate_period(self) -> QuestionnaireCreateRequest:
        if self.period_end is not None:
            if self.period_start is None:
                raise ValueError("period_start is required when period_end is provided.")
            if self.period_end < self.period_start:
                raise ValueError("period_end cannot be earlier than period_start.")
        return self


class QuestionnaireResponse(BaseModel):
    id: UUID
    user_id: UUID
    kind: QuestionnaireKind
    questionnaire_version: str
    schema_version: str
    period_start: date | None = None
    period_end: date | None = None
    answers: dict[str, Any]
    skipped_question_ids: list[str] = Field(default_factory=list)
    idempotency_key: str | None = None
    submitted_at: datetime
    created_at: datetime
