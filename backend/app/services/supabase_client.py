"""Request-scoped Supabase PostgREST/RPC client.

Every patient operation forwards the caller's verified Bearer JWT so PostgreSQL
Row Level Security (RLS) remains enforced. Never holds shared mutable auth state
and never uses a service-role key for patient routes.
"""

from __future__ import annotations

from typing import Any

import httpx

from app.core.config import Settings
from app.core.errors import ApiError


def map_postgrest_error(response: httpx.Response) -> ApiError:
    """Translate PostgREST / PostgreSQL error codes into safe API errors."""
    status = response.status_code
    pg_code = ""
    message = "Database request failed."
    try:
        body = response.json()
        if isinstance(body, dict):
            pg_code = str(body.get("code", ""))
            # Keep error messages safe — never leak row payloads
            if pg_code in ("40001", "PT409"):
                return ApiError(409, "stale_draft", "Setup changed elsewhere. Reload before continuing.")
            if pg_code == "23505":
                return ApiError(
                    409,
                    "conflict",
                    "Resource conflicts with an existing record or idempotency key.",
                )
            if pg_code in ("23514", "22023", "22P02"):
                return ApiError(400, "invalid_input", "Check the selected values and dates.")
            if pg_code == "42501":
                return ApiError(403, "forbidden", "Operation is not permitted for this user.")
            if pg_code == "PGRST116":
                return ApiError(404, "not_found", "Requested resource was not found.")
    except ValueError:
        pass

    if status == 401:
        return ApiError(401, "invalid_token", "Authentication required or token expired.")
    if status == 403:
        return ApiError(403, "forbidden", "Operation is not permitted for this user.")
    if status == 404:
        return ApiError(404, "not_found", "Requested resource was not found.")
    if status == 409:
        return ApiError(409, "conflict", "Resource conflicts with an existing record.")
    return ApiError(502 if status >= 500 else 400, "database_error", message)


class SupabaseRestClient:
    """Lightweight request-scoped REST/RPC wrapper around Supabase PostgREST."""

    def __init__(
        self,
        base_url: str,
        api_key: str,
        access_token: str,
        timeout: float = 10.0,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self._rest_url = f"{base_url.rstrip('/')}/rest/v1"
        self._api_key = api_key
        self._access_token = access_token
        self._timeout = timeout
        self._transport = transport

    def _headers(self, prefer: str | None = None) -> dict[str, str]:
        headers = {
            "apikey": self._api_key,
            "Authorization": f"Bearer {self._access_token}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }
        if prefer:
            headers["Prefer"] = prefer
        return headers

    async def select(
        self,
        table: str,
        params: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            resp = await client.get(
                f"{self._rest_url}/{table}",
                headers=self._headers(),
                params=params,
            )
        if resp.status_code >= 400:
            raise map_postgrest_error(resp)
        data = resp.json()
        return data if isinstance(data, list) else []

    async def insert(
        self,
        table: str,
        payload: dict[str, Any],
        on_conflict: str | None = None,
        merge_duplicates: bool = False,
    ) -> dict[str, Any]:
        prefer = "return=representation"
        params: dict[str, str] = {}
        if on_conflict:
            params["on_conflict"] = on_conflict
            resolution = "merge-duplicates" if merge_duplicates else "ignore-duplicates"
            prefer = f"resolution={resolution},return=representation"

        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            resp = await client.post(
                f"{self._rest_url}/{table}",
                headers=self._headers(prefer=prefer),
                params=params,
                json=payload,
            )
        if resp.status_code >= 400:
            raise map_postgrest_error(resp)
        data = resp.json()
        if isinstance(data, list):
            return data[0] if data else {}
        return data if isinstance(data, dict) else {}

    async def update(
        self,
        table: str,
        filters: dict[str, str],
        payload: dict[str, Any],
    ) -> list[dict[str, Any]]:
        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            resp = await client.patch(
                f"{self._rest_url}/{table}",
                headers=self._headers(prefer="return=representation"),
                params=filters,
                json=payload,
            )
        if resp.status_code >= 400:
            raise map_postgrest_error(resp)
        data = resp.json()
        return data if isinstance(data, list) else []

    async def rpc(self, function_name: str, payload: dict[str, Any]) -> Any:
        async with httpx.AsyncClient(timeout=self._timeout, transport=self._transport) as client:
            resp = await client.post(
                f"{self._rest_url}/rpc/{function_name}",
                headers=self._headers(),
                json=payload,
            )
        if resp.status_code >= 400:
            raise map_postgrest_error(resp)
        return resp.json()


def build_user_client(settings: Settings, access_token: str) -> SupabaseRestClient:
    if not settings.supabase_url or not settings.supabase_publishable_key:
        raise ApiError(
            503,
            "database_not_configured",
            "Supabase URL and publishable key must be configured.",
        )
    return SupabaseRestClient(
        base_url=settings.supabase_url,
        api_key=settings.supabase_publishable_key,
        access_token=access_token,
        timeout=settings.http_timeout_seconds,
    )
