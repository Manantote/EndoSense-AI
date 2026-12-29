"""Daily symptom log endpoints: GET & PUT /api/v1/patient/daily-logs."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Path, Query

from app.api.dependencies import get_current_user, get_user_db
from app.core.calendar_day import today
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.schemas.daily_log import DailyLogResponse, DailyLogUpsertRequest
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Daily Symptom Logs"])


@router.get(
    "/daily-logs",
    response_model=list[DailyLogResponse],
    summary="Read own daily symptom logs (local calendar dates, sparse — missing days stay absent)",
)
async def list_daily_logs(
    date_from: date | None = Query(default=None, alias="from"),
    date_to: date | None = Query(default=None, alias="to"),
    limit: int = Query(default=30, ge=1, le=366),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> list[DailyLogResponse]:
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

    rows = await db.select("daily_logs", params=params)
    return [DailyLogResponse(**row) for row in rows]


@router.put(
    "/daily-logs/{log_date}",
    response_model=DailyLogResponse,
    summary="Create or update one daily check-in for the given local calendar date",
)
async def upsert_daily_log(
    payload: DailyLogUpsertRequest,
    log_date: date = Path(..., description="Patient's local calendar date (YYYY-MM-DD)"),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> DailyLogResponse:
    if not date(1900, 1, 1) <= log_date <= today():
        raise ApiError(422, "invalid_date", "Choose a check-in date from 1900 through today.")
    # PostgREST merges only the supplied columns. An explicit null clears a value.
    body = payload.model_dump(mode="json", exclude_unset=True)
    if "symptoms" in body and body["symptoms"] is None and "symptoms_confirmed" not in body:
        body["symptoms_confirmed"] = None
    if not body:
        raise ApiError(422, "empty_log", "Choose at least one answer.")
    if all(value is None for value in body.values()):
        # Clearing the last answer is allowed, but must never create a blank day.
        rows = await db.update(
            "daily_logs",
            filters={"user_id": f"eq.{current_user.user_id}", "log_date": f"eq.{log_date.isoformat()}"},
            payload=body,
        )
        if not rows:
            raise ApiError(422, "empty_log", "Choose at least one answer.")
        return DailyLogResponse(**rows[0])
    body["log_date"] = log_date.isoformat()

    row = await db.insert(
        "daily_logs",
        payload=body,
        on_conflict="user_id,log_date",
        merge_duplicates=True,
    )
    return DailyLogResponse(**row)
