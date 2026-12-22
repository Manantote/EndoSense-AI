"""Onboarding draft & atomic completion endpoints."""

from __future__ import annotations

import hashlib
import json

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_current_user, get_user_db
from app.core.security import AuthenticatedUser
from app.schemas.onboarding import (
    OnboardingCompleteRequest,
    OnboardingCompleteResponse,
    OnboardingDraftResponse,
    OnboardingDraftUpsertRequest,
)
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Onboarding"])


def _canonical_request_hash(payload: OnboardingCompleteRequest) -> str:
    """Compute a deterministic SHA-256 hash of the onboarding submission body."""
    canonical_dict = payload.model_dump(mode="json", exclude={"idempotency_key"})
    encoded = json.dumps(canonical_dict, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(encoded).hexdigest()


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
    draft_row = await db.insert(
        "onboarding_drafts",
        payload={
            "current_step": payload.step,
            "questionnaire_version": payload.questionnaire_version,
            "schema_version": payload.schema_version,
            "answers": payload.answers,
            "skipped_question_ids": payload.skipped_question_ids,
            "goal_preference": payload.goal_preference,
        },
        on_conflict="user_id",
        merge_duplicates=True,
    )
    # Also update non-protected onboarding_step hint on profile if it exists
    await db.update(
        "profiles",
        filters={"user_id": f"eq.{current_user.user_id}"},
        payload={"onboarding_step": payload.step},
    )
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
    # Authenticated user identity is enforced inside PostgreSQL RPC via auth.uid()
    _ = current_user
    request_hash = _canonical_request_hash(payload)
    rpc_result = await db.rpc(
        "complete_onboarding",
        payload={
            "p_idempotency_key": payload.idempotency_key,
            "p_request_hash": request_hash,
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
    return OnboardingCompleteResponse(**rpc_result)
