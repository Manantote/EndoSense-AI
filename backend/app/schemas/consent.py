"""Append-only consent record schemas."""

from __future__ import annotations

from datetime import datetime
from uuid import UUID
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.common import ConsentDecision, ConsentPurpose, ConsentSource


class ConsentCreateRequest(BaseModel):
    """Append a versioned consent choice. Never overwrites historical decisions."""

    model_config = ConfigDict(extra="forbid")

    purpose: ConsentPurpose
    decision: ConsentDecision
    policy_version: Literal["v1"]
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


class ResearchStatus(BaseModel):
    decision: ConsentDecision | Literal["unanswered", "unconfirmed"]
    eligible: bool


def current_research_status(events: list[ConsentResponse]) -> ResearchStatus:
    """Use the newest server capture, never fall back to an older grant."""
    research = [event for event in events if event.purpose == "research"]
    if not research:
        return ResearchStatus(decision="unanswered", eligible=False)
    newest = max(event.captured_at for event in research)
    latest = [event for event in research if event.captured_at == newest]
    if any(event.decision == "withdrawn" for event in latest):
        return ResearchStatus(decision="withdrawn", eligible=False)
    if len(latest) != 1 or latest[0].policy_version != "v1":
        return ResearchStatus(decision="unconfirmed", eligible=False)
    decision = latest[0].decision
    return ResearchStatus(decision=decision, eligible=decision == "granted")
