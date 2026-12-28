"""Canonical enums and explicit frontend-to-backend value conversions.

Never silently converts unknown/missing values to defaults (no 0 for pain,
no 28 for cycle length, no 'moderate' for bleeding, no fake DOB from age).
"""

from __future__ import annotations

from typing import Literal

GoalPreference = Literal["tracking", "assessment", "both"]
OnboardingStep = Literal[
    "welcome", "about", "consent", "basic", "menstrual",
    "health", "goals", "review", "complete",
]
OnboardingDraftStep = Literal[
    "welcome", "about", "consent", "basic", "menstrual",
    "health", "goals", "review",
]
QuestionnaireKind = Literal["basic_onboarding", "daily_checkin", "historical_assessment"]
BleedingLevel = Literal["none", "spotting", "light", "moderate", "heavy"]
CycleFlowLevel = Literal["spotting", "light", "moderate", "heavy"]
FatigueLevel = Literal["none", "mild", "moderate", "severe"]
DailyImpact = Literal["none", "a_little", "some", "a_lot"]
MedicationTaken = Literal["yes", "no", "prefer_not_to_answer"]
SymptomCode = Literal[
    "cramps",
    "back_pain",
    "bloating",
    "painful_bowel_movements",
    "painful_urination",
    "nausea",
]
ConsentPurpose = Literal["terms_privacy", "research", "doctor_report_sharing"]
ConsentDecision = Literal["granted", "declined", "withdrawn"]
ConsentSource = Literal["onboarding", "settings", "report_share", "api"]
CycleSource = Literal["patient_reported", "onboarding", "imported"]

# Explicit mappings from current frontend labels -> canonical DB tokens
BLEEDING_MAP: dict[str, BleedingLevel] = {
    "none": "none",
    "spotting": "spotting",
    "light": "light",
    "medium": "moderate",   # Frontend health.ts uses 'Medium' -> DB 'moderate'
    "moderate": "moderate",
    "heavy": "heavy",
}

FATIGUE_MAP: dict[str, FatigueLevel] = {
    "none": "none",
    "mild": "mild",
    "moderate": "moderate",
    "severe": "severe",
}

IMPACT_MAP: dict[str, DailyImpact] = {
    "none": "none",
    "a little": "a_little",
    "a_little": "a_little",
    "some": "some",
    "a lot": "a_lot",
    "a_lot": "a_lot",
}

MEDICATION_MAP: dict[str, MedicationTaken] = {
    "yes": "yes",
    "no": "no",
    "prefer not to answer": "prefer_not_to_answer",
    "prefer not to say": "prefer_not_to_answer",
    "prefer_not_to_answer": "prefer_not_to_answer",
}

SYMPTOM_MAP: dict[str, SymptomCode] = {
    "cramps": "cramps",
    "back pain": "back_pain",
    "back_pain": "back_pain",
    "bloating": "bloating",
    "painful bowel movements": "painful_bowel_movements",
    "painful_bowel_movements": "painful_bowel_movements",
    "painful urination": "painful_urination",
    "painful_urination": "painful_urination",
    "nausea": "nausea",
}

GOAL_MAP: dict[str, GoalPreference] = {
    "tracking": "tracking",
    "track my health": "tracking",
    "assessment": "assessment",
    "assess my symptoms": "assessment",
    "both": "both",
    "track and assess": "both",
}


def _label(value: str) -> str:
    if not isinstance(value, str):
        raise ValueError("Expected text.")
    return value.strip().lower()


def normalize_bleeding(value: str | None) -> BleedingLevel | None:
    if value is None:
        return None
    normalized = BLEEDING_MAP.get(_label(value))
    if normalized is None:
        raise ValueError(
            "Invalid bleeding value. Allowed: none, spotting, light, moderate (or Medium), heavy."
        )
    return normalized


def normalize_cycle_flow(value: str | None) -> CycleFlowLevel | None:
    if value is None:
        return None
    normalized = normalize_bleeding(value)
    if normalized == "none":
        raise ValueError("Cycle flow cannot be 'none'. Allowed: spotting, light, moderate, heavy.")
    return normalized


def normalize_fatigue_level(value: str | None) -> FatigueLevel | None:
    if value is None:
        return None
    normalized = FATIGUE_MAP.get(_label(value))
    if normalized is None:
        raise ValueError("Invalid fatigue_level. Allowed: none, mild, moderate, severe.")
    return normalized


def normalize_daily_impact(value: str | None) -> DailyImpact | None:
    if value is None:
        return None
    normalized = IMPACT_MAP.get(_label(value))
    if normalized is None:
        raise ValueError(
            "Invalid daily_impact. Allowed: none, a_little (or 'A little'), some, a_lot (or 'A lot')."
        )
    return normalized


def normalize_medication_taken(value: str | None) -> MedicationTaken | None:
    if value is None:
        return None
    normalized = MEDICATION_MAP.get(_label(value))
    if normalized is None:
        raise ValueError(
            "Invalid medication_taken. Allowed: yes, no, prefer_not_to_answer."
        )
    return normalized


def normalize_symptoms(values: list[str] | None) -> list[SymptomCode] | None:
    if values is None:
        return None
    if not isinstance(values, list):
        raise ValueError("Expected a list.")
    result: list[SymptomCode] = []
    seen: set[str] = set()
    for raw in values:
        code = SYMPTOM_MAP.get(_label(raw))
        if code is None:
            raise ValueError("Choose a supported symptom.")
        if code not in seen:
            seen.add(code)
            result.append(code)
    return result


def normalize_goal(value: str | None) -> GoalPreference | None:
    if value is None:
        return None
    normalized = GOAL_MAP.get(_label(value))
    if normalized is None:
        raise ValueError(
            "Invalid goal_preference. Allowed: tracking, assessment, both."
        )
    return normalized
