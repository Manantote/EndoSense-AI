"""Supabase JWT verification (JWKS with caching/rotation, HS256, or Auth API).

Never accepts unverified decoded claims. Never logs raw access tokens.
"""

from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import httpx
import jwt
from jwt import InvalidTokenError, PyJWK

from app.core.config import Settings
from app.core.errors import ApiError

ALLOWED_ASYMMETRIC_ALGS = ("ES256", "RS256", "EdDSA")
ALLOWED_SYMMETRIC_ALGS = ("HS256",)


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified identity derived strictly from a validated Supabase token."""

    user_id: UUID
    access_token: str
    email: str | None = None
    role: str = "authenticated"
    token_exp: int | None = None


class JWKSCache:
    """Thread-safe in-memory JWKS cache supporting automatic key rotation."""

    def __init__(self, ttl_seconds: int = 300) -> None:
        self._ttl_seconds = ttl_seconds
        self._keys: list[dict[str, Any]] = []
        self._fetched_at: float = 0.0

    def _is_expired(self) -> bool:
        return not self._keys or (time.monotonic() - self._fetched_at) >= self._ttl_seconds

    async def get_signing_key(
        self,
        jwks_url: str,
        kid: str | None,
        timeout: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> Any:
        if self._is_expired():
            await self.refresh(jwks_url, timeout=timeout, transport=transport)

        key = self._find_key(kid)
        if key is None:
            # Key may have rotated before TTL elapsed — refresh once.
            await self.refresh(jwks_url, timeout=timeout, transport=transport)
            key = self._find_key(kid)

        if key is None:
            raise ApiError(401, "invalid_token_key", "Signing key could not be verified.")
        return PyJWK.from_dict(key).key

    def _find_key(self, kid: str | None) -> dict[str, Any] | None:
        if kid is None:
            return self._keys[0] if len(self._keys) == 1 else None
        for entry in self._keys:
            if entry.get("kid") == kid:
                return entry
        return None

    async def refresh(
        self,
        jwks_url: str,
        timeout: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        async with httpx.AsyncClient(timeout=timeout, transport=transport) as client:
            response = await client.get(jwks_url)
            response.raise_for_status()
            payload = response.json()
        keys = payload.get("keys")
        if not isinstance(keys, list) or not keys:
            raise ApiError(503, "auth_keys_unavailable", "Authentication signing keys unavailable.")
        self._keys = keys
        self._fetched_at = time.monotonic()


_jwks_cache = JWKSCache()


def _extract_user_from_claims(claims: dict[str, Any], access_token: str) -> AuthenticatedUser:
    sub = claims.get("sub")
    if not sub or not isinstance(sub, str):
        raise ApiError(401, "invalid_token_subject", "Token is missing a valid subject claim.")
    try:
        user_id = UUID(sub)
    except ValueError as exc:
        raise ApiError(401, "invalid_token_subject", "Token subject is not a valid UUID.") from exc

    role = claims.get("role")
    if role != "authenticated":
        raise ApiError(403, "invalid_role", "Only authenticated patient sessions are permitted.")

    email = claims.get("email") if isinstance(claims.get("email"), str) else None
    exp = claims.get("exp") if isinstance(claims.get("exp"), int) else None
    return AuthenticatedUser(
        user_id=user_id,
        access_token=access_token,
        email=email,
        role=role,
        token_exp=exp,
    )


async def verify_supabase_token(
    access_token: str,
    settings: Settings,
    jwks_cache: JWKSCache | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> AuthenticatedUser:
    """Validate a Supabase Bearer access token and return the verified user."""
    if not access_token or len(access_token.split(".")) != 3:
        raise ApiError(401, "invalid_token_format", "Malformed bearer access token.")

    mode = settings.supabase_jwt_verify_mode
    if mode == "auth_api":
        return await _verify_via_auth_api(access_token, settings, transport=transport)

    if not settings.effective_jwt_issuer:
        raise ApiError(503, "auth_not_configured", "Authentication verifier is not configured.")

    try:
        header = jwt.get_unverified_header(access_token)
    except InvalidTokenError as exc:
        raise ApiError(401, "invalid_token_header", "Access token header is invalid.") from exc

    alg = header.get("alg")
    if mode == "hs256":
        if alg not in ALLOWED_SYMMETRIC_ALGS:
            raise ApiError(401, "unsupported_algorithm", "Unsupported token signing algorithm.")
        if not settings.supabase_jwt_secret:
            raise ApiError(503, "auth_not_configured", "HS256 verifier secret is not configured.")
        signing_key: Any = settings.supabase_jwt_secret
        allowed_algs = list(ALLOWED_SYMMETRIC_ALGS)
    else:
        if alg not in ALLOWED_ASYMMETRIC_ALGS:
            raise ApiError(401, "unsupported_algorithm", "Unsupported token signing algorithm.")
        if not settings.effective_jwks_url:
            raise ApiError(503, "auth_not_configured", "JWKS URL is not configured.")
        cache = jwks_cache or _jwks_cache
        try:
            signing_key = await cache.get_signing_key(
                settings.effective_jwks_url,
                kid=header.get("kid"),
                timeout=settings.http_timeout_seconds,
                transport=transport,
            )
        except httpx.HTTPError as exc:
            raise ApiError(
                503,
                "auth_keys_unavailable",
                "Unable to retrieve authentication signing keys.",
            ) from exc
        allowed_algs = list(ALLOWED_ASYMMETRIC_ALGS)

    try:
        claims = jwt.decode(
            access_token,
            signing_key,
            algorithms=allowed_algs,
            audience=settings.supabase_jwt_audience,
            issuer=settings.effective_jwt_issuer,
            options={"require": ["exp", "sub", "aud", "iss"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise ApiError(401, "token_expired", "Access token has expired. Please sign in again.") from exc
    except InvalidTokenError as exc:
        raise ApiError(401, "invalid_token", "Access token verification failed.") from exc

    return _extract_user_from_claims(claims, access_token)


async def _verify_via_auth_api(
    access_token: str,
    settings: Settings,
    transport: httpx.AsyncBaseTransport | None = None,
) -> AuthenticatedUser:
    if not settings.supabase_url or not settings.supabase_publishable_key:
        raise ApiError(503, "auth_not_configured", "Supabase Auth endpoint is not configured.")

    headers = {
        "apikey": settings.supabase_publishable_key,
        "Authorization": f"Bearer {access_token}",
    }
    try:
        async with httpx.AsyncClient(
            timeout=settings.http_timeout_seconds, transport=transport
        ) as client:
            response = await client.get(f"{settings.supabase_url}/auth/v1/user", headers=headers)
    except httpx.HTTPError as exc:
        raise ApiError(503, "auth_unavailable", "Authentication service is temporarily unavailable.") from exc

    if response.status_code != 200:
        raise ApiError(401, "invalid_token", "Access token could not be verified.")

    data = response.json()
    try:
        user_id = UUID(str(data.get("id", "")))
    except ValueError as exc:
        raise ApiError(401, "invalid_token_subject", "Verified user ID is invalid.") from exc

    role = data.get("role")
    if role != "authenticated":
        raise ApiError(403, "invalid_role", "Only authenticated patient sessions are permitted.")

    return AuthenticatedUser(
        user_id=user_id,
        access_token=access_token,
        email=data.get("email") if isinstance(data.get("email"), str) else None,
        role=role,
    )
