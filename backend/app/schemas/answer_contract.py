"""Write-only rules for basic_onboarding v1. Legacy reads stay unmodified."""
import re
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import NoReturn

from pydantic_core import PydanticCustomError

from app.core.calendar_day import calendar_date

YES_NO = {"Yes", "No"}
OPTIONAL = YES_NO | {"Prefer not to say"}
CHOICES = {
    "cycle_regularity": YES_NO | {"Sometimes"},
    "usual_period_duration_category": {"1-2 days", "3-4 days", "5 days", "6-7 days", "8+ days"},
    "usual_flow": {"light", "moderate", "heavy"},
    "has_diagnosed_condition": OPTIONAL,
    "family_history_reproductive": OPTIONAL,
    "taking_medications": YES_NO,
    "reproductive_stage": {"Regular menstruating", "Trying to conceive", "Pregnant",
                           "Postpartum", "Perimenopause / Menopause", "Prefer not to say"},
}
RANGES = {"menarche_age_years": (7, 25), "usual_cycle_length_days": (15, 90)}
DETAILS = {"diagnosed_conditions_detail": "has_diagnosed_condition",
           "medications_detail": "taking_medications"}
ACTIVE = set(CHOICES) | set(RANGES) | set(DETAILS) | {"last_period_start_date"}
MARKER = "onboarding_skipped_all_optional"
DRAFT = {"draft_display_name", "draft_age_or_dob", "draft_height_cm", "draft_weight_kg",
         "draft_terms_privacy_accepted", "draft_research_consent_decision"}


def invalid(hint: str) -> NoReturn:
    raise PydanticCustomError("invalid_answer", "{hint}", {"hint": hint})


def validate_answers(answers: dict, skipped: list[str], *, draft: bool = False) -> None:
    keys = set(answers)
    if keys - ACTIVE - {MARKER} - (DRAFT if draft else set()):
        invalid("Remove unsupported questions.")
    # Existing v1 clients also mark unvisited and hidden fields as skipped.
    if len(set(skipped)) != len(skipped) or set(skipped) - ACTIVE - {"family_history_detail"}:
        invalid("Use each supported skip ID at most once.")
    if keys.intersection(skipped):
        invalid("An answer cannot also be skipped.")
    if MARKER in answers and (answers[MARKER] is not True or keys & ACTIVE):
        invalid("Remove the empty questionnaire marker when answers are present.")
    for key in keys & CHOICES.keys():
        if not isinstance(answers[key], str) or answers[key] not in CHOICES[key]:
            invalid(f"Choose a supported option for {key}.")
    for key in keys & RANGES.keys():
        low, high = RANGES[key]
        if type(answers[key]) is not int or not low <= answers[key] <= high:
            invalid(f"Enter a whole number from {low} to {high} for {key}.")
    if "usual_cycle_length_days" in keys and answers.get("cycle_regularity") not in ("Yes", "Sometimes"):
        invalid("Remove cycle length unless regularity is Yes or Sometimes.")
    for key in keys & DETAILS.keys():
        value = answers[key]
        if answers.get(DETAILS[key]) != "Yes" or not isinstance(value, str) or not value.strip():
            invalid(f"Check the parent answer and text for {key}.")
        answers[key] = value.strip()
    if "last_period_start_date" in keys:
        try:
            calendar_date(answers["last_period_start_date"])
        except (TypeError, ValueError):
            invalid("Choose a valid last period date through today.")
    for key in keys & DRAFT:
        value = answers[key]
        if key == "draft_terms_privacy_accepted":
            if type(value) is not bool:
                invalid("Check the privacy choice.")
        elif not isinstance(value, str):
            invalid("Check the draft profile fields.")
        elif key == "draft_research_consent_decision" and value not in ("", "granted", "declined"):
            invalid("Check the optional research choice.")
        elif key == "draft_display_name" and len(value.strip(" ")) > 80:
            invalid("Use a name of at most 80 characters.")
        elif key == "draft_age_or_dob" and value.strip(" \t\r\n"):
            age = value.strip(" \t\r\n")
            try:
                if re.fullmatch(r"[0-9]{1,3}", age):
                    if not 10 <= int(age) <= 120:
                        raise ValueError
                elif not (re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", age)
                          and date(1900, 1, 1) <= date.fromisoformat(age) <= datetime.now(timezone.utc).date()):
                    raise ValueError
            except ValueError:
                invalid("Check age or date of birth.")
        elif key in ("draft_height_cm", "draft_weight_kg") and value.strip(" \t\r\n"):
            low, high = (90, 240) if key == "draft_height_cm" else (25, 250)
            try:
                number = value.strip(" \t\r\n")
                if not re.fullmatch(r"[0-9]{1,3}(?:\.[0-9]{1,2})?", number) or not low <= Decimal(number) <= high:
                    raise ValueError
            except ValueError:
                invalid("Check height and weight.")
