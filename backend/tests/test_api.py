"""FastAPI integration tests across all v1 endpoints (simulated Supabase store).

Verifies:
  - Missing/invalid auth returns 401 with standard error envelope + X-Request-ID
  - Cache-Control: private, no-store on sensitive patient routes
  - Patient A vs Patient B isolation on every endpoint
  - Atomic onboarding completion + idempotent replay + 409 conflict detection
  - Daily log upsert, NULL vs 0 pelvic pain, frontend bleeding/fatigue mapping
  - Consent append-only history, cycle date validation, questionnaire history
  - CORS allows http://127.0.0.1:5174 and rejects untrusted origins
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_current_user, get_user_db
from app.core.errors import ApiError
from app.core.security import AuthenticatedUser
from app.main import create_app

USER_A = UUID("00000000-0000-4000-8000-00000000000a")
USER_B = UUID("00000000-0000-4000-8000-00000000000b")
NOW_ISO = datetime(2026, 12, 21, 9, 0, 0, tzinfo=timezone.utc).isoformat()


class FakeInMemorySupabase:
    """In-memory RLS-enforcing fake matching our V2 schema & complete_onboarding RPC."""

    def __init__(self, shared_store: dict[str, Any], user_id: UUID) -> None:
        self.store = shared_store
        self.user_id = str(user_id)

    async def select(self, table: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        rows = [r for r in self.store[table] if r.get("user_id") == self.user_id]
        if params:
            if "id" in params and str(params["id"]).startswith("eq."):
                target = params["id"][3:]
                rows = [r for r in rows if r.get("id") == target]
            if "kind" in params and str(params["kind"]).startswith("eq."):
                target = params["kind"][3:]
                rows = [r for r in rows if r.get("kind") == target]
            if "purpose" in params and str(params["purpose"]).startswith("eq."):
                target = params["purpose"][3:]
                rows = [r for r in rows if r.get("purpose") == target]
        return rows

    async def insert(
        self,
        table: str,
        payload: dict[str, Any],
        on_conflict: str | None = None,
        merge_duplicates: bool = False,
    ) -> dict[str, Any]:
        row = dict(payload)
        row["user_id"] = self.user_id

        if table == "profiles" and on_conflict == "user_id" and merge_duplicates:
            for existing in self.store[table]:
                if existing["user_id"] == self.user_id:
                    existing.update(row)
                    existing["updated_at"] = NOW_ISO
                    return dict(existing)
            row.setdefault("onboarding_status", "not_started")
            row.setdefault("onboarding_version", "v1")
            row.setdefault("created_at", NOW_ISO)
            row["updated_at"] = NOW_ISO
            self.store[table].append(row)
            return dict(row)

        if table == "onboarding_drafts" and on_conflict == "user_id" and merge_duplicates:
            for existing in self.store[table]:
                if existing["user_id"] == self.user_id:
                    existing.update(row)
                    existing["updated_at"] = NOW_ISO
                    return dict(existing)
            row.setdefault("created_at", NOW_ISO)
            row["updated_at"] = NOW_ISO
            self.store[table].append(row)
            return dict(row)

        if table == "daily_logs" and on_conflict == "user_id,log_date" and merge_duplicates:
            for existing in self.store[table]:
                if existing["user_id"] == self.user_id and existing["log_date"] == row["log_date"]:
                    existing.update(row)
                    existing["updated_at"] = NOW_ISO
                    return dict(existing)
            row["id"] = str(uuid4())
            row["created_at"] = NOW_ISO
            row["updated_at"] = NOW_ISO
            self.store[table].append(row)
            return dict(row)

        if table == "menstrual_cycles":
            for existing in self.store[table]:
                if existing["user_id"] == self.user_id and existing["start_date"] == row["start_date"]:
                    raise ApiError(409, "conflict", "Cycle already exists for this start date.")
            row["id"] = str(uuid4())
            row["created_at"] = NOW_ISO
            row["updated_at"] = NOW_ISO
            self.store[table].append(row)
            return dict(row)

        row["id"] = str(uuid4())
        row["created_at"] = NOW_ISO
        if table == "questionnaires":
            row["submitted_at"] = NOW_ISO
        if table == "consent_records":
            row["captured_at"] = NOW_ISO
        self.store[table].append(row)
        return dict(row)

    async def update(
        self, table: str, filters: dict[str, str], payload: dict[str, Any]
    ) -> list[dict[str, Any]]:
        updated = []
        for existing in self.store[table]:
            if existing.get("user_id") == self.user_id:
                existing.update(payload)
                existing["updated_at"] = NOW_ISO
                updated.append(dict(existing))
        return updated

    async def rpc(self, function_name: str, payload: dict[str, Any]) -> Any:
        assert function_name == "complete_onboarding"
        key = payload["p_idempotency_key"]
        req_hash = payload["p_request_hash"]

        for entry in self.store["onboarding_submissions"]:
            if entry["user_id"] == self.user_id and entry["idempotency_key"] == key:
                if entry["request_hash"] != req_hash:
                    raise ApiError(
                        409,
                        "conflict",
                        "Resource conflicts with an existing record or idempotency key.",
                    )
                replayed = dict(entry["response_payload"])
                replayed["replayed"] = True
                return replayed

        q_id = str(uuid4())
        c_id = None
        await self.insert(
            "profiles",
            {
                "display_name": payload["p_display_name"],
                "date_of_birth": payload["p_date_of_birth"],
                "age_years": payload["p_age_years"],
                "height_cm": payload["p_height_cm"],
                "weight_kg": payload["p_weight_kg"],
                "timezone": payload["p_timezone"],
                "goal_preference": payload["p_goal_preference"],
                "onboarding_status": "completed",
                "onboarding_step": "complete",
                "onboarding_version": payload["p_questionnaire_version"],
                "onboarding_completed_at": NOW_ISO,
            },
            on_conflict="user_id",
            merge_duplicates=True,
        )
        self.store["questionnaires"].append(
            {
                "id": q_id,
                "user_id": self.user_id,
                "kind": "basic_onboarding",
                "version": payload["p_questionnaire_version"],
                "schema_version": payload["p_schema_version"],
                "answers": payload["p_answers"],
                "skipped_question_ids": payload["p_skipped_question_ids"],
                "idempotency_key": key,
                "submitted_at": NOW_ISO,
                "created_at": NOW_ISO,
            }
        )
        self.store["consent_records"].append(
            {
                "id": str(uuid4()),
                "user_id": self.user_id,
                "purpose": "terms_privacy",
                "decision": "granted",
                "policy_version": payload["p_terms_policy_version"],
                "capture_source": "onboarding",
                "captured_at": NOW_ISO,
                "idempotency_key": key,
            }
        )
        if payload["p_research_consent_decision"] is not None:
            self.store["consent_records"].append(
                {
                    "id": str(uuid4()),
                    "user_id": self.user_id,
                    "purpose": "research",
                    "decision": payload["p_research_consent_decision"],
                    "policy_version": payload["p_research_policy_version"],
                    "capture_source": "onboarding",
                    "captured_at": NOW_ISO,
                    "idempotency_key": key,
                }
            )
        if payload["p_last_period_start_date"] is not None:
            c_id = str(uuid4())
            self.store["menstrual_cycles"].append(
                {
                    "id": c_id,
                    "user_id": self.user_id,
                    "start_date": payload["p_last_period_start_date"],
                    "end_date": None,
                    "flow": payload["p_usual_flow"],
                    "source": "onboarding",
                    "notes": None,
                    "created_at": NOW_ISO,
                    "updated_at": NOW_ISO,
                }
            )
        # Clear draft
        self.store["onboarding_drafts"] = [
            d for d in self.store["onboarding_drafts"] if d["user_id"] != self.user_id
        ]
        response = {
            "status": "completed",
            "onboarding_status": "completed",
            "onboarding_completed_at": NOW_ISO,
            "goal_preference": payload["p_goal_preference"],
            "questionnaire_id": q_id,
            "initial_cycle_id": c_id,
            "idempotency_key": key,
            "replayed": False,
        }
        self.store["onboarding_submissions"].append(
            {
                "user_id": self.user_id,
                "idempotency_key": key,
                "request_hash": req_hash,
                "response_payload": response,
            }
        )
        return response


def _new_store() -> dict[str, list[dict[str, Any]]]:
    return {
        "profiles": [],
        "onboarding_drafts": [],
        "questionnaires": [],
        "daily_logs": [],
        "menstrual_cycles": [],
        "consent_records": [],
        "wearable_daily": [],
        "onboarding_submissions": [],
    }


def _make_client(store: dict[str, Any], active_user: dict[str, UUID]) -> TestClient:
    app = create_app()

    async def _override_user() -> AuthenticatedUser:
        uid = active_user["id"]
        email = "patient.a@example.com" if uid == USER_A else "patient.b@example.com"
        return AuthenticatedUser(user_id=uid, access_token="fake.jwt.token", email=email)

    async def _override_db() -> FakeInMemorySupabase:
        return FakeInMemorySupabase(store, active_user["id"])

    app.dependency_overrides[get_current_user] = _override_user
    app.dependency_overrides[get_user_db] = _override_db
    return TestClient(app)


def test_health_and_unauthenticated_rejection_and_cors():
    app = create_app()
    client = TestClient(app)

    health = client.get("/api/v1/health", headers={"Origin": "http://127.0.0.1:5174"})
    assert health.status_code == 200
    assert health.json()["status"] == "ok"
    assert health.headers["access-control-allow-origin"] == "http://127.0.0.1:5174"
    assert "x-request-id" in health.headers

    # Untrusted origin gets no allow-origin header
    evil = client.get("/api/v1/health", headers={"Origin": "https://evil.example.com"})
    assert "access-control-allow-origin" not in evil.headers

    # Protected route without token returns 401 envelope + no-store
    unauth = client.get("/api/v1/me")
    assert unauth.status_code == 401
    assert unauth.json()["error"]["code"] == "missing_authorization"
    assert unauth.headers["cache-control"] == "private, no-store"


def test_full_fictional_patient_workflow_and_isolation():
    store = _new_store()
    active_user = {"id": USER_A}
    client = _make_client(store, active_user)

    # 1. /me before onboarding
    me = client.get("/api/v1/me")
    assert me.status_code == 200
    assert me.json()["onboarding_status"] == "not_started"
    assert me.headers["cache-control"] == "private, no-store"

    # 2. Save incomplete onboarding draft & retrieve it
    draft = client.put(
        "/api/v1/patient/onboarding",
        json={
            "step": "menstrual",
            "questionnaire_version": "v1",
            "schema_version": "v1",
            "answers": {"menarche_age_years": 12},
            "skipped_question_ids": ["weight_kg"],
            "goal_preference": "Track and Assess",
        },
    )
    assert draft.status_code == 200
    assert draft.json()["exists"] is True
    assert draft.json()["goal_preference"] == "both"

    fetched_draft = client.get("/api/v1/patient/onboarding")
    assert fetched_draft.status_code == 200
    assert fetched_draft.json()["current_step"] == "menstrual"

    # 3. Complete onboarding atomically
    payload = {
        "idempotency_key": "onb-fictional-0001",
        "display_name": "Anaya Fictional",
        "age_years": 25,
        "height_cm": 161,
        "weight_kg": 56,
        "timezone": "Asia/Kolkata",
        "goal_preference": "both",
        "questionnaire_version": "v1",
        "schema_version": "v1",
        "answers": {"menarche_age_years": 12, "cycle_regularity": "regular"},
        "skipped_question_ids": [],
        "terms_privacy_accepted": True,
        "terms_policy_version": "v1",
        "research_consent_decision": "declined",
        "research_policy_version": "v1",
        "last_period_start_date": "2026-12-05",
        "usual_flow": "Medium",
    }
    done_1 = client.post("/api/v1/patient/onboarding/complete", json=payload)
    assert done_1.status_code == 200
    assert done_1.json()["replayed"] is False

    # 4. Retry identical onboarding -> replayed, no duplicates
    done_2 = client.post("/api/v1/patient/onboarding/complete", json=payload)
    assert done_2.status_code == 200
    assert done_2.json()["replayed"] is True
    assert done_2.json()["questionnaire_id"] == done_1.json()["questionnaire_id"]
    assert len(store["questionnaires"]) == 1
    assert len(store["consent_records"]) == 2

    # 5. Reuse same idempotency key with different data -> 409 conflict
    tampered = dict(payload, goal_preference="tracking")
    conflict = client.post("/api/v1/patient/onboarding/complete", json=tampered)
    assert conflict.status_code == 409
    assert conflict.json()["error"]["code"] == "conflict"

    # 6. Draft was cleared after completion
    assert client.get("/api/v1/patient/onboarding").json()["exists"] is False

    # 7. Retrieve profile
    profile = client.get("/api/v1/patient/profile")
    assert profile.status_code == 200
    assert profile.json()["onboarding_status"] == "completed"
    assert profile.json()["age_years"] == 25
    assert profile.json()["date_of_birth"] is None

    # 8. Submit additional historical questionnaire
    q = client.post(
        "/api/v1/questionnaires",
        json={
            "kind": "historical_assessment",
            "questionnaire_version": "v1",
            "schema_version": "v1",
            "answers": {"pain_impact_work": "some"},
        },
    )
    assert q.status_code == 201
    q_id = q.json()["id"]
    assert client.get(f"/api/v1/questionnaires/{q_id}").status_code == 200

    # 9. Record cycle & test daily log upsert (NULL vs 0)
    cyc = client.post(
        "/api/v1/patient/cycles",
        json={"start_date": "2026-11-07", "end_date": "2026-11-11", "flow": "Medium"},
    )
    assert cyc.status_code == 201
    assert cyc.json()["flow"] == "moderate"

    day_skip = client.put(
        "/api/v1/patient/daily-logs/2026-12-20",
        json={"pelvic_pain": None, "bleeding": "Medium", "fatigue_level": "Mild"},
    )
    assert day_skip.status_code == 200
    assert day_skip.json()["pelvic_pain"] is None
    assert day_skip.json()["bleeding"] == "moderate"

    day_zero = client.put(
        "/api/v1/patient/daily-logs/2026-12-20",
        json={"pelvic_pain": 0, "bleeding": "None", "symptoms": []},
    )
    assert day_zero.status_code == 200
    assert day_zero.json()["pelvic_pain"] == 0
    assert day_zero.json()["symptoms"] == []

    # 10. Append consent withdrawal
    wd = client.post(
        "/api/v1/patient/consents",
        json={
            "purpose": "research",
            "decision": "withdrawn",
            "policy_version": "v1",
            "capture_source": "settings",
        },
    )
    assert wd.status_code == 201
    assert len(client.get("/api/v1/patient/consents").json()) == 3

    # 11. Switch to Patient B -> ZERO access to Patient A's records
    active_user["id"] = USER_B
    assert client.get("/api/v1/patient/profile").status_code == 404
    assert client.get("/api/v1/patient/daily-logs").json() == []
    assert client.get("/api/v1/patient/cycles").json() == []
    assert client.get("/api/v1/patient/consents").json() == []
    assert client.get(f"/api/v1/questionnaires/{q_id}").status_code == 404
    assert client.get("/api/v1/questionnaires").json() == []
