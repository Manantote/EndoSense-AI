"""Shared FastAPI <-> PostgreSQL validation parity tests using common JSON fixtures."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from pydantic_core import PydanticCustomError

from app.schemas.answer_contract import validate_answers

FIXTURES_PATH = (
    Path(__file__).resolve().parents[2]
    / "supabase"
    / "tests"
    / "validation_parity_fixtures.json"
)


def _load_fixtures() -> dict:
    return json.loads(FIXTURES_PATH.read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", _load_fixtures()["valid"], ids=lambda c: c["name"])
def test_shared_valid_onboarding_fixtures_pass(case: dict) -> None:
    validate_answers(dict(case["answers"]), list(case["skipped"]), draft=case.get("draft", False))


@pytest.mark.parametrize("case", _load_fixtures()["invalid"], ids=lambda c: c["name"])
def test_shared_invalid_onboarding_fixtures_fail(case: dict) -> None:
    with pytest.raises(PydanticCustomError):
        validate_answers(dict(case["answers"]), list(case["skipped"]), draft=case.get("draft", False))
