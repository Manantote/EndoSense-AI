"""Schema validation, canonical conversions, and missing-value semantic tests."""

from __future__ import annotations

from datetime import date, timedelta

import pytest
from pydantic import ValidationError

from app.schemas.cycle import CycleCreateRequest
from app.schemas.daily_log import DailyLogUpsertRequest
from app.schemas.onboarding import OnboardingCompleteRequest
from app.schemas.profile import ProfileUpdateRequest
from app.schemas.questionnaire import QuestionnaireCreateRequest


def test_daily_log_null_vs_zero_and_frontend_mappings():
    skipped = DailyLogUpsertRequest(
        pelvic_pain=None,
        bleeding="Medium",
        fatigue_level="Severe",
        symptoms=["Cramps", "Back pain", "cramps"],
        daily_impact="A little",
        medication_taken="Prefer not to answer",
    )
    assert skipped.pelvic_pain is None
    assert skipped.bleeding == "moderate"
    assert skipped.fatigue_level == "severe"
    assert skipped.fatigue is None  # Never auto-mapped from fatigue_level!
    assert skipped.symptoms == ["cramps", "back_pain"]
    assert skipped.daily_impact == "a_little"
    assert skipped.medication_taken == "prefer_not_to_answer"

    explicit_zero = DailyLogUpsertRequest(pelvic_pain=0, symptoms=[])
    assert explicit_zero.pelvic_pain == 0
    assert explicit_zero.symptoms == []


def test_daily_log_rejects_invalid_values_and_ownership_forgery():
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(pelvic_pain=11)
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(pelvic_pain=-1)
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(bleeding="extreme")
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(fatigue_level="very_tired")
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(symptoms=["unknown_symptom"])
    with pytest.raises(ValidationError):
        DailyLogUpsertRequest(user_id="00000000-0000-4000-8000-00000000000b")  # type: ignore[call-arg]


def test_profile_age_and_dob_mutually_exclusive_and_protected_fields_forbidden():
    with pytest.raises(ValidationError):
        ProfileUpdateRequest(age_years=24, date_of_birth=date(2002, 1, 1))
    with pytest.raises(ValidationError):
        ProfileUpdateRequest(onboarding_status="completed")  # type: ignore[call-arg]
    with pytest.raises(ValidationError):
        ProfileUpdateRequest(user_id="00000000-0000-4000-8000-00000000000b")  # type: ignore[call-arg]

    ok = ProfileUpdateRequest(goal_preference="Track and Assess", age_years=24)
    assert ok.goal_preference == "both"
    assert ok.date_of_birth is None


def test_onboarding_requires_privacy_acceptance_and_maps_goals():
    with pytest.raises(ValidationError):
        OnboardingCompleteRequest(
            idempotency_key="key-12345678",
            display_name="Fictional A",
            goal_preference="tracking",
            answers={"menarche_age_years": 12},
            terms_privacy_accepted=False,
        )

    valid = OnboardingCompleteRequest(
        idempotency_key="key-12345678",
        display_name="Fictional A",
        goal_preference="Assess My Symptoms",
        answers={"menarche_age_years": 12},
        terms_privacy_accepted=True,
        usual_flow="Medium",
    )
    assert valid.goal_preference == "assessment"
    assert valid.usual_flow == "moderate"
    assert valid.research_consent_decision is None  # Never auto-opted in!


def test_cycle_and_questionnaire_date_validation():
    with pytest.raises(ValidationError):
        CycleCreateRequest(start_date=date(2026, 10, 10), end_date=date(2026, 10, 5))
    with pytest.raises(ValidationError):
        CycleCreateRequest(start_date=date.today() + timedelta(days=2))
    with pytest.raises(ValidationError):
        CycleCreateRequest(start_date=date(2026, 10, 1), flow="none")

    with pytest.raises(ValidationError):
        QuestionnaireCreateRequest(
            kind="historical_assessment",
            questionnaire_version="v1",
            period_start=date(2026, 10, 10),
            period_end=date(2026, 10, 1),
            answers={"q1": True},
        )
    with pytest.raises(ValidationError):
        QuestionnaireCreateRequest(
            kind="onboarding_basic",  # type: ignore[arg-type]  # old unaligned alias rejected
            questionnaire_version="v1",
            answers={"q1": True},
        )
