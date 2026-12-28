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


@pytest.mark.parametrize("answers,skips", [
    ({"cycle_regularity": "Yes"}, ["cycle_regularity"]),
    ({"cycle_regularity": "Yes"}, ["usual_flow", "usual_flow"]),
    ({"cycle_regularity": "Yes"}, ["unknown"]),
    ({"onboarding_skipped_all_optional": True, "usual_flow": "light"}, []),
    ({"usual_cycle_length_days": 28, "cycle_regularity": "No"}, []),
    ({"cycle_regularity": "Sometimes", "usual_cycle_length_days": 91}, []),
    ({"menarche_age_years": 6}, []), ({"menarche_age_years": 26}, []),
    ({"menarche_age_years": True}, []), ({"menarche_age_years": 12.5}, []),
    ({"usual_period_duration_category": "unknown"}, []),
    ({"diagnosed_conditions_detail": "fictional", "has_diagnosed_condition": "No"}, []),
    ({"medications_detail": "fictional"}, []),
    ({"family_history_detail": "fictional"}, []),
    ({"reproductive_stage": []}, []),
    ({"last_period_start_date": "2026-02-30"}, []),
])
def test_consistent_questionnaire_rejections(answers, skips):
    from app.schemas.onboarding import OnboardingDraftUpsertRequest
    for model, extra in [
        (OnboardingDraftUpsertRequest, {"step": "health"}),
        (OnboardingCompleteRequest, dict(display_name="Fictional", goal_preference="both",
                                        terms_privacy_accepted=True, idempotency_key="fictional-key")),
        (QuestionnaireCreateRequest, dict(kind="basic_onboarding", questionnaire_version="v1")),
    ]:
        with pytest.raises(ValidationError):
            model(answers=answers, skipped_question_ids=skips, **extra)


def test_answer_copy_consistency():
    base = dict(display_name="Fictional", goal_preference="both", terms_privacy_accepted=True,
                idempotency_key="fictional-key",
                answers={"usual_flow": "moderate", "last_period_start_date": "2026-01-02"})
    model = OnboardingCompleteRequest(**base, usual_flow="Medium")
    assert model.last_period_start_date == date(2026, 1, 2)
    for mismatch in ({"usual_flow": "Heavy"}, {"last_period_start_date": "2026-01-03"}):
        with pytest.raises(ValidationError):
            OnboardingCompleteRequest(**base, **mismatch)


def test_postgrest_detail_is_not_returned():
    import httpx
    from app.services.supabase_client import map_postgrest_error
    error = map_postgrest_error(httpx.Response(400, json={"code": "23514", "message": "private text"}))
    assert "private text" not in error.message
