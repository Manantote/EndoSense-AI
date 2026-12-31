"""Onboarding draft & atomic completion endpoints."""

from __future__ import annotations

import asyncio
import hashlib
import json
from datetime import datetime

from pydantic import ValidationError
from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_current_user, get_user_db
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.schemas.onboarding import (
    OnboardingCompleteRequest,
    OnboardingCompleteResponse,
    OnboardingDraftResponse,
    OnboardingDraftUpsertRequest,
)
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Onboarding"])


# Bound memory while serializing draft creation with completion in this API process.
# Conditional updates and the RPC's user-scoped lock also work across workers.
_locks = [asyncio.Lock() for _ in range(128)]


def _write_lock(user: AuthenticatedUser) -> asyncio.Lock:
    return _locks[hash(user.user_id) % len(_locks)]


def _canonical_request_hash(payload: OnboardingCompleteRequest) -> str:
    """Compute a deterministic SHA-256 hash of the onboarding submission body."""
    canonical_dict = payload.model_dump(mode="json", exclude={"idempotency_key", "expected_updated_at"})
    encoded = json.dumps(canonical_dict, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


def _compatible(row: dict) -> bool:
    try:
        OnboardingDraftUpsertRequest(
            step=row.get("current_step"), questionnaire_version=row.get("questionnaire_version"),
            schema_version=row.get("schema_version"), answers=row.get("answers"),
            skipped_question_ids=row.get("skipped_question_ids"), goal_preference=row.get("goal_preference"),
        )
    except ValidationError:
        return False
    return True


async def _check_existing(db: SupabaseRestClient, owner: dict) -> dict | None:
    rows = await db.select("onboarding_drafts", params={**owner, "limit": "1"})
    if rows and not _compatible(rows[0]):
        raise ApiError(409, "incompatible_draft", "This saved version needs review before continuing.")
    return rows[0] if rows else None


@router.get(
    "/onboarding",
    response_model=OnboardingDraftResponse,
    summary="Retrieve saved server-side onboarding draft for resumption",
)
async def get_onboarding_draft(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> OnboardingDraftResponse:
    rows = await db.select(
        "onboarding_drafts",
        params={"user_id": f"eq.{current_user.user_id}", "limit": "1"},
    )
    if not rows:
        return OnboardingDraftResponse(exists=False)
    row = rows[0]
    return OnboardingDraftResponse(
        exists=True,
        compatible=_compatible(row),
        current_step=row.get("current_step"),
        questionnaire_version=row.get("questionnaire_version"),
        schema_version=row.get("schema_version"),
        answers=row.get("answers") or {},
        skipped_question_ids=row.get("skipped_question_ids") or [],
        goal_preference=row.get("goal_preference"),
        updated_at=row.get("updated_at"),
    )


@router.put(
    "/onboarding",
    response_model=OnboardingDraftResponse,
    summary="Save partial onboarding checkpoint & answers server-side (no browser storage)",
)
async def save_onboarding_draft(
    payload: OnboardingDraftUpsertRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> OnboardingDraftResponse:
    owner = {"user_id": f"eq.{current_user.user_id}"}
    body = payload.model_dump(mode="json", exclude={"step", "expected_updated_at"})
    body["current_step"] = payload.step
    async with _write_lock(current_user):
        if payload.expected_updated_at is None:
            profiles = await db.select("profiles", params={**owner, "select": "onboarding_status"})
            if profiles and profiles[0]["onboarding_status"] == "completed":
                raise ApiError(409, "already_completed", "Setup is complete. Reload to continue.")
            # A concurrent first save conflicts with the existing primary key.
            draft_row = await db.insert("onboarding_drafts", payload=body)
        else:
            await _check_existing(db, owner)
            rows = await db.update(
                "onboarding_drafts",
                filters={**owner, "updated_at": f"eq.{payload.expected_updated_at.isoformat()}"},
                payload=body,
            )
            if not rows:
                raise ApiError(409, "stale_draft", "Setup changed elsewhere. Reload before continuing.")
            draft_row = rows[0]
    return OnboardingDraftResponse(
        exists=True,
        current_step=draft_row.get("current_step", payload.step),
        questionnaire_version=draft_row.get("questionnaire_version", payload.questionnaire_version),
        schema_version=draft_row.get("schema_version", payload.schema_version),
        answers=draft_row.get("answers", payload.answers),
        skipped_question_ids=draft_row.get("skipped_question_ids", payload.skipped_question_ids),
        goal_preference=draft_row.get("goal_preference", payload.goal_preference),
        updated_at=draft_row.get("updated_at"),
    )


@router.post(
    "/onboarding/complete",
    response_model=OnboardingCompleteResponse,
    status_code=status.HTTP_200_OK,
    summary="Atomically and idempotently complete patient onboarding",
)
async def complete_onboarding(
    payload: OnboardingCompleteRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> OnboardingCompleteResponse:
    async with _write_lock(current_user):
        return await _complete_once(payload, current_user, db)


async def _complete_once(
    payload: OnboardingCompleteRequest, current_user: AuthenticatedUser, db: SupabaseRestClient,
) -> OnboardingCompleteResponse:
    request_hash = _canonical_request_hash(payload)
    # Reuse pre-existing ledger keys. For new accounts one initial setup per user
    # shares the SQL advisory lock even when tabs generate different client keys.
    previous = await db.select("onboarding_submissions", params={
        "user_id": f"eq.{current_user.user_id}", "select": "idempotency_key",
        "order": "created_at.asc", "limit": "1",
    })
    if not previous:
        draft = await _check_existing(db, {"user_id": f"eq.{current_user.user_id}"})
        revision = datetime.fromisoformat(draft["updated_at"]) if draft else None
        if "expected_updated_at" in payload.model_fields_set and revision != payload.expected_updated_at:
            raise ApiError(409, "stale_draft", "Setup changed elsewhere. Reload before continuing.")
    operation_key = previous[0]["idempotency_key"] if previous else "initial-onboarding-v1"
    rpc_result = await db.rpc(
        "complete_onboarding",
        payload={
            "p_idempotency_key": operation_key,
            "p_request_hash": request_hash,
            "p_expected_updated_at": (
                payload.expected_updated_at.isoformat() if payload.expected_updated_at else None
            ),
            "p_display_name": payload.display_name,
            "p_date_of_birth": payload.date_of_birth.isoformat() if payload.date_of_birth else None,
            "p_age_years": payload.age_years,
            "p_height_cm": float(payload.height_cm) if payload.height_cm is not None else None,
            "p_weight_kg": float(payload.weight_kg) if payload.weight_kg is not None else None,
            "p_timezone": payload.timezone,
            "p_goal_preference": payload.goal_preference,
            "p_questionnaire_version": payload.questionnaire_version,
            "p_schema_version": payload.schema_version,
            "p_answers": payload.answers,
            "p_skipped_question_ids": payload.skipped_question_ids,
            "p_terms_privacy_accepted": payload.terms_privacy_accepted,
            "p_terms_policy_version": payload.terms_policy_version,
            "p_research_consent_decision": payload.research_consent_decision,
            "p_research_policy_version": payload.research_policy_version,
            "p_last_period_start_date": (
                payload.last_period_start_date.isoformat() if payload.last_period_start_date else None
            ),
            "p_usual_flow": payload.usual_flow,
        },
    )
    return OnboardingCompleteResponse(**{**rpc_result, "idempotency_key": payload.idempotency_key})
