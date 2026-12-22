"""Patient profile endpoints: GET/PUT /api/v1/patient/profile."""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user, get_user_db
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.schemas.profile import ProfileResponse, ProfileUpdateRequest
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Patient Profile"])


@router.get(
    "/profile",
    response_model=ProfileResponse,
    summary="Read authenticated patient's profile and onboarding checkpoint",
)
async def get_profile(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> ProfileResponse:
    rows = await db.select(
        "profiles",
        params={
            "user_id": f"eq.{current_user.user_id}",
            "limit": "1",
        },
    )
    if not rows:
        raise ApiError(404, "profile_not_found", "Patient profile has not been created yet.")
    return ProfileResponse(**rows[0])


@router.put(
    "/profile",
    response_model=ProfileResponse,
    summary="Create or update authenticated patient's editable profile fields",
)
async def upsert_profile(
    payload: ProfileUpdateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> ProfileResponse:
    data = payload.model_dump(mode="json", exclude_unset=True)
    if not data:
        raise ApiError(400, "empty_update", "Provide at least one editable profile field.")

    # Ensure mutually exclusive age source when explicitly switching between them
    if "date_of_birth" in data and data["date_of_birth"] is not None:
        data["age_years"] = None
    elif "age_years" in data and data["age_years"] is not None:
        data["date_of_birth"] = None

    row = await db.insert(
        "profiles",
        payload=data,
        on_conflict="user_id",
        merge_duplicates=True,
    )
    if not row:
        rows = await db.select(
            "profiles",
            params={"user_id": f"eq.{current_user.user_id}", "limit": "1"},
        )
        if not rows:
            raise ApiError(500, "profile_write_failed", "Unable to retrieve updated profile.")
        row = rows[0]
    return ProfileResponse(**row)
