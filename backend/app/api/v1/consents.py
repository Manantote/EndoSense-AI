"""Append-only consent endpoints: GET/POST /api/v1/patient/consents."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import get_current_user, get_user_db
from app.core.security import AuthenticatedUser
from app.schemas.common import ConsentPurpose
from app.schemas.consent import (
    ConsentCreateRequest, ConsentResponse, ResearchStatus, current_research_status,
)
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/patient", tags=["Consents"])


@router.get(
    "/consents",
    response_model=list[ConsentResponse],
    summary="Read authenticated patient's append-only consent & withdrawal history",
)
async def list_consents(
    purpose: ConsentPurpose | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> list[ConsentResponse]:
    params: dict[str, str] = {
        "user_id": f"eq.{current_user.user_id}",
        "order": "captured_at.desc,id.desc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if purpose is not None:
        params["purpose"] = f"eq.{purpose}"
    rows = await db.select("consent_records", params=params)
    return [ConsentResponse(**row) for row in rows]


@router.get("/consents/research/current", response_model=ResearchStatus)
async def research_status(
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> ResearchStatus:
    rows = await db.select("consent_records", params={
        "user_id": f"eq.{current_user.user_id}", "purpose": "eq.research",
        "order": "captured_at.desc,id.desc", "limit": "2",
    })
    return current_research_status([ConsentResponse(**row) for row in rows])


@router.post(
    "/consents",
    response_model=ConsentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Append a new versioned consent decision (never overwrites history)",
)
async def append_consent(
    payload: ConsentCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> ConsentResponse:
    _ = current_user
    body = payload.model_dump(mode="json")
    row = await db.insert("consent_records", payload=body)
    return ConsentResponse(**row)
