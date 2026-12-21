"""Read-only wearable measurements endpoint: GET /api/v1/patient/wearables."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import get_current_user, get_user_db
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.schemas.wearable import WearableDailyResponse
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Wearables"])


@router.get(
    "/wearables",
    response_model=list[WearableDailyResponse],
    summary="Read own imported wearable measurements with source provenance",
)
async def list_wearables(
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    limit: int = Query(default=30, ge=1, le=366),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> list[WearableDailyResponse]:
    if date_from and date_to and date_to < date_from:
        raise ApiError(400, "invalid_date_range", "'to' date cannot be earlier than 'from' date.")

    params: dict[str, str] = {
        "user_id": f"eq.{current_user.user_id}",
        "order": "log_date.desc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if date_from and date_to:
        params["and"] = f"(log_date.gte.{date_from.isoformat()},log_date.lte.{date_to.isoformat()})"
    elif date_from:
        params["log_date"] = f"gte.{date_from.isoformat()}"
    elif date_to:
        params["log_date"] = f"lte.{date_to.isoformat()}"

    rows = await db.select("wearable_daily", params=params)
    return [WearableDailyResponse(**row) for row in rows]
