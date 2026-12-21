"""Read-only wearable daily measurement schemas."""

from __future__ import annotations

from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel


class WearableDailyResponse(BaseModel):
    id: UUID
    log_date: date
    provider: str
    steps: int | None = None
    sleep_minutes: int | None = None
    resting_hr_bpm: int | None = None
    source_record_id: str | None = None
    imported_at: datetime | None = None
    created_at: datetime
