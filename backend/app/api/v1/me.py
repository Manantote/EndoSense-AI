"""Authenticated identity endpoint: GET /api/v1/me."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user, get_user_db
from app.core.security import AuthenticatedUser
from app.schemas.profile import MeResponse
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(tags=["Identity"])


@router.get("/me", response_model=MeResponse, summary="Get verified user identity & setup state")
async def get_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> MeResponse:
    rows = await db.select(
        "profiles",
        params={
            "select": "user_id,onboarding_status,onboarding_step,goal_preference",
            "user_id": f"eq.{current_user.user_id}",
            "limit": "1",
        },
    )
    profile = rows[0] if rows else None
    return MeResponse(
        user_id=current_user.user_id,
        email=current_user.email,
        role=current_user.role,
        onboarding_status=profile.get("onboarding_status", "not_started") if profile else "not_started",
        onboarding_step=profile.get("onboarding_step") if profile else None,
        goal_preference=profile.get("goal_preference") if profile else None,
        profile_exists=profile is not None,
    )
