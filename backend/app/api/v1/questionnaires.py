"""Versioned questionnaire endpoints: POST/GET /api/v1/questionnaires."""

from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.api.dependencies import get_current_user, get_user_db
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.schemas.common import QuestionnaireKind
from app.schemas.questionnaire import QuestionnaireCreateRequest, QuestionnaireResponse
from app.services.supabase_client import SupabaseRestClient

router = APIRouter(prefix="/questionnaires", tags=["Questionnaires"])


def _to_response(row: dict) -> QuestionnaireResponse:
    return QuestionnaireResponse(
        id=row["id"],
        user_id=row["user_id"],
        kind=row["kind"],
        questionnaire_version=row["version"],
        schema_version=row["schema_version"],
        period_start=row.get("period_start"),
        period_end=row.get("period_end"),
        answers=row["answers"],
        skipped_question_ids=row.get("skipped_question_ids") or [],
        idempotency_key=row.get("idempotency_key"),
        submitted_at=row["submitted_at"],
        created_at=row["created_at"],
    )


@router.post(
    "",
    response_model=QuestionnaireResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit an immutable, versioned questionnaire response",
)
async def create_questionnaire(
    payload: QuestionnaireCreateRequest,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> QuestionnaireResponse:
    _ = current_user
    body = {
        "kind": payload.kind,
        "version": payload.questionnaire_version,
        "schema_version": payload.schema_version,
        "period_start": payload.period_start.isoformat() if payload.period_start else None,
        "period_end": payload.period_end.isoformat() if payload.period_end else None,
        "answers": payload.answers,
        "skipped_question_ids": payload.skipped_question_ids,
        "idempotency_key": payload.idempotency_key,
    }
    row = await db.insert("questionnaires", payload=body)
    return _to_response(row)


@router.get(
    "",
    response_model=list[QuestionnaireResponse],
    summary="List authenticated patient's questionnaire history",
)
async def list_questionnaires(
    kind: QuestionnaireKind | None = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> list[QuestionnaireResponse]:
    params: dict[str, str] = {
        "user_id": f"eq.{current_user.user_id}",
        "order": "created_at.desc",
        "limit": str(limit),
        "offset": str(offset),
    }
    if kind is not None:
        params["kind"] = f"eq.{kind}"
    rows = await db.select("questionnaires", params=params)
    return [_to_response(row) for row in rows]


@router.get(
    "/{questionnaire_id}",
    response_model=QuestionnaireResponse,
    summary="Read a single questionnaire response owned by the authenticated patient",
)
async def get_questionnaire(
    questionnaire_id: UUID,
    current_user: AuthenticatedUser = Depends(get_current_user),
    db: SupabaseRestClient = Depends(get_user_db),
) -> QuestionnaireResponse:
    rows = await db.select(
        "questionnaires",
        params={
            "id": f"eq.{questionnaire_id}",
            "user_id": f"eq.{current_user.user_id}",
            "limit": "1",
        },
    )
    if not rows:
        raise ApiError(404, "questionnaire_not_found", "Questionnaire record not found.")
    return _to_response(rows[0])
