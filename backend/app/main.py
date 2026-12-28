"""FastAPI application entrypoint for EndoSense AI."""

from __future__ import annotations

import uuid

from app.core.calendar_day import offset_minutes
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import (
    consents,
    cycles,
    daily_logs,
    health,
    me,
    onboarding,
    profiles,
    questionnaires,
    wearables,
)
from app.core.config import get_settings
from app.core.errors import ApiError, error_envelope


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version="0.2.0",
        description=(
            "Privacy-focused backend API for EndoSense AI patient onboarding, "
            "consent management, versioned questionnaires, menstrual cycles, "
            "and daily symptom monitoring. Uses Supabase Auth JWT validation and "
            "PostgreSQL Row Level Security (RLS)."
        ),
        openapi_url="/openapi.json",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID", "Idempotency-Key", "X-UTC-Offset-Minutes"],
    )

    @app.middleware("http")
    async def request_id_and_cache_headers(request: Request, call_next):
        request_id = str(uuid.uuid4())
        request.state.request_id = request_id
        try:
            offset = int(request.headers.get("X-UTC-Offset-Minutes", "0"))
            if not -720 <= offset <= 840:
                raise ValueError
        except ValueError:
            return JSONResponse(status_code=422, content=error_envelope(
                "invalid_offset", "Check your device time zone.", request_id,
            ))
        token = offset_minutes.set(offset)
        try:
            response = await call_next(request)
        finally:
            offset_minutes.reset(token)
        response.headers["X-Request-ID"] = request_id
        if request.url.path.startswith("/api/v1/") and not request.url.path.endswith("/health"):
            response.headers["Cache-Control"] = "private, no-store"
            response.headers["Pragma"] = "no-cache"
        return response

    @app.exception_handler(ApiError)
    async def handle_api_error(request: Request, exc: ApiError) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        return JSONResponse(
            status_code=exc.status_code,
            content=error_envelope(exc.code, exc.message, request_id),
        )

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(
        request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        # Never interpolate validation messages, submitted keys, or values.
        fields = {
            "answers", "skipped_question_ids", "display_name", "age_years", "date_of_birth",
            "height_cm", "weight_kg", "goal_preference", "schema_version", "questionnaire_version",
            "start_date", "end_date", "log_date", "last_period_start_date", "usual_flow",
            "symptoms", "pelvic_pain", "fatigue", "bleeding", "medication_taken", "fatigue_level",
            "daily_impact", "policy_version", "terms_privacy_accepted", "kind", "timezone",
        }
        safe_issues = []
        for error in exc.errors()[:5]:
            loc = error.get("loc", ())
            field = loc[1] if len(loc) > 1 and loc[1] in fields else "form"
            hint = "Check the entered value."
            if error["type"] == "missing":
                hint = "This field is required."
            elif error["type"] == "extra_forbidden":
                hint = "Remove unsupported fields."
            elif error["type"] == "invalid_answer":
                field = "answers"
                hint = error["ctx"]["hint"]  # fixed, server-defined text only
            safe_issues.append(f"{field}: {hint}")
        return JSONResponse(
            status_code=422,
            content=error_envelope(
                "validation_error",
                "; ".join(safe_issues) or "Request validation failed.",
                request_id,
            ),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(request: Request, _exc: Exception) -> JSONResponse:
        request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
        return JSONResponse(
            status_code=500,
            content=error_envelope(
                "internal_error",
                "An unexpected server error occurred.",
                request_id,
            ),
        )

    prefix = "/api/v1"
    app.include_router(health.router, prefix=prefix)
    app.include_router(me.router, prefix=prefix)
    app.include_router(profiles.router, prefix=prefix)
    app.include_router(onboarding.router, prefix=prefix)
    app.include_router(questionnaires.router, prefix=prefix)
    app.include_router(daily_logs.router, prefix=prefix)
    app.include_router(cycles.router, prefix=prefix)
    app.include_router(consents.router, prefix=prefix)
    app.include_router(wearables.router, prefix=prefix)

    return app


app = create_app()
