"""Append-only consent record schemas."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import ConsentDecision, ConsentPurpose, ConsentSource


class ConsentCreateRequest(BaseModel):
    """Append a versioned consent choice. Never overwrites historical decisions."""

    model_config = ConfigDict(extra="forbid")

    purpose: ConsentPurpose
    decision: ConsentDecision
    policy_version: str = Field(min_length=1, max_length=50)
    capture_source: ConsentSource = "api"
    idempotency_key: str | None = Field(default=None, min_length=1, max_length=128)


class ConsentResponse(BaseModel):
    id: UUID
    purpose: ConsentPurpose
    decision: ConsentDecision
    policy_version: str
    capture_source: ConsentSource
    captured_at: datetime
    idempotency_key: str | None = None
