"""Menstrual cycle tracking endpoints: GET/POST /api/v1/patient/cycles."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import get_current_user, get_user_db
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.schemas.cycle import CycleCreateRequest, CycleResponse
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Menstrual Cycles"])


@router.get(
    "/cycles",
    response_model=list[CycleResponse],
    summary="List own reported menstrual cycle records",
)
async def list_cycles(
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    limit: int = Query(default=24, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> list[CycleResponse]:
    if date_from and date_to and date_to < date_from:
        raise ApiError(400, "invalid_date_range", "'to' date cannot be earlier than 'from' date.")

    params: dict[str, str] = {
        "user_id": f"eq.{current_user.user_id}",
        "order": "start_date.desc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if date_from and date_to:
        params["and"] = (
            f"(start_date.gte.{date_from.isoformat()},start_date.lte.{date_to.isoformat()})"
        )
    elif date_from:
        params["start_date"] = f"gte.{date_from.isoformat()}"
    elif date_to:
        params["start_date"] = f"lte.{date_to.isoformat()}"

    rows = await db.select("menstrual_cycles", params=params)
    return [CycleResponse(**row) for row in rows]


@router.post(
    "/cycles",
    response_model=CycleResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a reported menstrual cycle event (does not invent cycle lengths)",
)
async def create_cycle(
    payload: CycleCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> CycleResponse:
    _ = current_user
    body = payload.model_dump(mode="json")
    row = await db.insert("menstrual_cycles", payload=body)
    return CycleResponse(**row)
