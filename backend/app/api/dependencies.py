"""FastAPI dependency providers."""

from __future__ import annotations

from fastapi import Depends, Header

from app.core.config import Settings, get_settings
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser, verify_supabase_token
from app.services.supabase_client import SupabaseRestClient, build_user_client


def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization:
        raise ApiError(401, "missing_authorization", "Authorization bearer token is required.")
    parts = authorization.strip().split()
    if len(parts) != 2 or parts[0].lower() != "bearer":
        raise ApiError(401, "invalid_authorization_header", "Use 'Authorization: Bearer <token>'.")
    return parts[1]


async def get_current_user(
    authorization: str | None = Header(default=None, alias="Authorization"),
    settings: Settings = Depends(get_settings),
) -> AuthenticatedUser:
    """Validate Supabase Bearer token and return verified user identity."""
    token = _extract_bearer_token(authorization)
    return await verify_supabase_token(token, settings=settings)


def get_user_db(
    current_user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> SupabaseRestClient:
    """Return a request-scoped Supabase REST client authenticated as current_user."""
    return build_user_client(settings, current_user.access_token)
