"""Regression tests for single symptom confirmation, consent withdrawal, and parity."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import uuid4

import pytest
from pydantic import ValidationError

from app.schemas.consent import ConsentResponse, current_research_status
from app.schemas.daily_log import DailyLogUpsertRequest


def test_symptoms_confirmed_rules() -> None:
    # Unanswered (null)
    d1 = DailyLogUpsertRequest(symptoms=None)
    assert d1.symptoms is None and d1.symptoms_confirmed is None

    # Legacy ambiguous empty array (allowed, stays unconfirmed)
    d2 = DailyLogUpsertRequest(symptoms=[])
    assert d2.symptoms == [] and d2.symptoms_confirmed is None

    # Explicitly confirmed no symptoms
    d3 = DailyLogUpsertRequest(symptoms=[], symptoms_confirmed=True)
    assert d3.symptoms == [] and d3.symptoms_confirmed is True

    # Explicitly confirmed non-empty symptoms
    d4 = DailyLogUpsertRequest(symptoms=["Cramps"], symptoms_confirmed=True)
    assert d4.symptoms == ["cramps"] and d4.symptoms_confirmed is True

    # Reject confirmed=True with null symptoms
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(symptoms=None, symptoms_confirmed=True)

    # Reject confirmed=False
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(symptoms=[], symptoms_confirmed=False)


def test_consent_withdrawal_overrides_earlier_grant_and_keeps_history() -> None:
    t1 = datetime(2026, 12, 1, 10, 0, tzinfo=timezone.utc)
    t2 = datetime(2026, 12, 2, 10, 0, tzinfo=timezone.utc)
    granted = ConsentResponse(
        id=uuid4(),
        purpose="research",
        decision="granted",
        policy_version="v1",
        capture_source="onboarding",
        captured_at=t1,
    )
    withdrawn = ConsentResponse(
        id=uuid4(),
        purpose="research",
        decision="withdrawn",
        policy_version="v1",
        capture_source="settings",
        captured_at=t2,
    )
    assert current_research_status([granted]).eligible is True
    assert current_research_status([withdrawn, granted]).eligible is False
    assert current_research_status([withdrawn, granted]).decision == "withdrawn"
    assert current_research_status([]).decision == "unanswered"
    assert current_research_status([]).eligible is False
