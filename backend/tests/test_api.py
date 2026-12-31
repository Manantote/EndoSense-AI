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

        if table == "onboarding_drafts":
            if any(item["user_id"] == self.user_id for item in self.store[table]):
                raise ApiError(409, "conflict", "Draft already exists.")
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
                if "log_date" in filters and filters["log_date"] != "eq." + existing["log_date"]:
                    continue
                if "updated_at" in filters and filters["updated_at"] != "eq." + existing["updated_at"]:
                    continue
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

        draft = next((d for d in self.store["onboarding_drafts"] if d["user_id"] == self.user_id), None)
        assert payload["p_expected_updated_at"] == (draft["updated_at"] if draft else None)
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
            "skipped_question_ids": ["usual_flow"],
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
        "answers": {"menarche_age_years": 12, "cycle_regularity": "Yes"},
        "skipped_question_ids": [],
        "terms_privacy_accepted": True,
        "terms_policy_version": "v1",
        "research_consent_decision": "declined",
        "research_policy_version": "v1",
        "last_period_start_date": "2026-12-05",
        "usual_flow": "Medium",
    }
    stale = dict(payload, expected_updated_at="2020-01-01T00:00:00Z")
    assert client.post("/api/v1/patient/onboarding/complete", json=stale).status_code == 409
    assert not store["questionnaires"]
    payload["expected_updated_at"] = draft.json()["updated_at"]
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

    # A remount or another tab may generate a fresh client key.
    replay = client.post("/api/v1/patient/onboarding/complete", json=dict(payload, idempotency_key="new-tab-retry"))
    assert replay.status_code == 200 and replay.json()["replayed"]
    assert replay.json()["questionnaire_id"] == done_1.json()["questionnaire_id"]
    assert len(store["onboarding_submissions"]) == 1
    assert len(store["consent_records"]) == 2
    assert client.put("/api/v1/patient/onboarding", json={"step": "basic"}).status_code == 409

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

    # 8. Unapproved historical writes are blocked. Existing records stay readable.
    q = client.post(
        "/api/v1/questionnaires",
        json={
            "kind": "historical_assessment",
            "questionnaire_version": "v1",
            "schema_version": "v1",
            "answers": {"pain_impact_work": "some"},
        },
    )
    assert q.status_code == 422
    q_id = done_1.json()["questionnaire_id"]
    store["questionnaires"].append(dict(store["questionnaires"][0], id=str(uuid4()),
                                       kind="historical_assessment", version="legacy"))
    assert client.get("/api/v1/questionnaires").json()[-1]["questionnaire_version"] == "legacy"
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


def test_partial_daily_edit_preserves_omissions_and_explicit_clears():
    client = _make_client(_new_store(), {"id": USER_A})
    path = "/api/v1/patient/daily-logs/2026-12-19"
    assert client.put(path, json={}).status_code == 422
    assert client.put(path, json={"symptoms": None}).status_code == 422
    entry = {"fatigue": 7, "period_started": False, "symptoms": ["Bloating"], "pelvic_pain": 4}
    first = client.put(path, json=entry).json()
    edited = client.put(path, json={"pelvic_pain": 0}).json()
    assert edited["id"] == first["id"]
    assert edited["fatigue"] == 7 and edited["period_started"] is False
    assert edited["pelvic_pain"] == 0 and edited["symptoms"] == ["bloating"]
    for value in ([], None):
        changed = client.put(path, json={"symptoms": value}).json()
        assert changed["symptoms"] == value and changed["pelvic_pain"] == 0
        assert client.get("/api/v1/patient/daily-logs").json()[0]["symptoms"] == value


def test_draft_rejects_stale_checkpoints():
    client = _make_client(_new_store(), {"id": USER_A})
    path = "/api/v1/patient/onboarding"
    draft = client.put(path, json={"step": "basic"}).json()
    assert client.put(path, json={"step": "about"}).status_code == 409
    update = {"step": "health", "expected_updated_at": draft["updated_at"]}
    assert client.put(path, json=update).status_code == 200
    stale = {"step": "basic", "expected_updated_at": "2020-01-01T00:00:00Z"}
    assert client.put(path, json=stale).status_code == 409
    assert client.get(path).json()["current_step"] == "health"
    assert client.get("/api/v1/me").json()["onboarding_status"] == "in_progress"


def test_invalid_answers_and_private_errors_are_rejected_before_writes():
    store = _new_store()
    client = _make_client(store, {"id": USER_A})
    marker = "fictional-private-key"
    for path, body in [
        ("/patient/daily-logs/2026-01-01", {"symptoms": [marker]}),
        ("/patient/daily-logs/2026-01-01", {"symptoms": [123]}),
        ("/patient/daily-logs/2026-01-01", {"symptoms": {marker: 1}}),
        ("/patient/daily-logs/2026-01-01", {"bleeding": []}),
        ("/patient/daily-logs/2999-01-01", {"pelvic_pain": 0}),
        ("/patient/cycles", {"start_date": "2026-01-01", "end_date": "2999-01-01"}),
        ("/patient/onboarding", {"step": "basic", marker: "private"}),
        ("/patient/onboarding", {"step": "basic", "schema_version": "unknown"}),
        ("/patient/onboarding", {"step": "basic", "answers": {marker: True}}),
        ("/patient/onboarding/complete", {"display_name": {}, "goal_preference": 1}),
    ]:
        method = client.put if "daily-logs" in path or path.endswith("onboarding") else client.post
        response = method("/api/v1" + path, json=body, headers={"X-Request-ID": marker})
        assert response.status_code == 422
        assert marker not in response.text and marker not in response.headers["X-Request-ID"]
    assert not any(store.values())


def test_research_withdrawal_and_policy_history_are_independent():
    store = _new_store()
    user = {"id": USER_A}
    client = _make_client(store, user)
    path = "/api/v1/patient/consents"
    current = path + "/research/current"
    assert client.get(current).json() == {"decision": "unanswered", "eligible": False}
    for i, (purpose, decision, expected) in enumerate([
        ("research", "declined", False), ("research", "granted", True),
        ("doctor_report_sharing", "withdrawn", True), ("research", "withdrawn", False),
    ]):
        response = client.post(path, json={"purpose": purpose, "decision": decision, "policy_version": "v1"})
        assert response.status_code == 201
        store["consent_records"][-1]["captured_at"] = f"2026-11-01T00:00:0{i}Z"
        assert client.get(current).json()["eligible"] is expected
    assert len(store["consent_records"]) == 4
    assert client.put("/api/v1/patient/daily-logs/2026-01-01", json={"pelvic_pain": 0}).status_code == 200
    user["id"] = USER_B
    assert client.get(current).json()["decision"] == "unanswered"


def test_incompatible_snapshot_cannot_be_replaced():
    store = _new_store()
    client = _make_client(store, {"id": USER_A})
    path = "/api/v1/patient/onboarding"
    draft = client.put(path, json={"step": "basic"}).json()
    store["onboarding_drafts"][0]["schema_version"] = "older"
    assert client.get(path).json()["compatible"] is False
    assert client.put(path, json={"step": "about", "expected_updated_at": draft["updated_at"]}).status_code == 409
    assert store["onboarding_drafts"][0]["current_step"] == "basic"


def test_patient_calendar_boundaries():
    from datetime import timedelta
    client = _make_client(_new_store(), {"id": USER_A})
    path = "/api/v1/patient/daily-logs/"
    for offset in (-720, 0, 840):
        local = (datetime.now(timezone.utc) + timedelta(minutes=offset)).date()
        headers = {"X-UTC-Offset-Minutes": str(offset)}
        for day, expected in [(local, 200), (local + timedelta(days=1), 422)]:
            assert client.put(path + day.isoformat(), headers=headers, json={"pelvic_pain": 0}).status_code == expected
    assert client.put(path + "2026-01-01", headers={"X-UTC-Offset-Minutes": "900"},
                      json={"pelvic_pain": 0}).status_code == 422


def test_only_current_unambiguous_research_grant_qualifies():
    from app.schemas.consent import ConsentResponse, current_research_status
    event = ConsentResponse(id=uuid4(), purpose="research", decision="granted", capture_source="settings",
                            policy_version="v1", captured_at=NOW_ISO)
    assert current_research_status([event]).eligible
    assert not current_research_status([event.model_copy(update={"policy_version": "legacy"})]).eligible
    assert not current_research_status([event, event.model_copy(update={"decision": "declined"})]).eligible
    assert not current_research_status([event, event.model_copy(update={"decision": "withdrawn"})]).eligible


def test_onboarding_at_local_midnight(monkeypatch):
    from datetime import timedelta
    from app.core import calendar_day

    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return instant.astimezone(tz)

    monkeypatch.setattr(calendar_day, "datetime", Clock)
    path = "/api/v1/patient/onboarding/complete"
    for offset, zone in [(840, "Pacific/Kiritimati"), (-720, "Etc/GMT+12"), (330, "Asia/Kolkata")]:
        store = _new_store()
        client = _make_client(store, {"id": USER_A})
        headers = {"X-UTC-Offset-Minutes": str(offset)}
        day = "2027-01-01"
        payload = dict(idempotency_key="midnight-test", display_name="Fictional", age_years=25,
                       timezone=zone, goal_preference="tracking", terms_privacy_accepted=True,
                       answers={"last_period_start_date": day}, last_period_start_date=day)
        midnight = datetime(2027, 1, 1, tzinfo=timezone(timedelta(minutes=offset)))
        instant = midnight - timedelta(seconds=1)
        assert client.post(path, headers=headers, json=payload).status_code == 422
        instant = midnight
        first = client.post(path, headers=headers, json=payload)
        assert first.status_code == 200 and not first.json()["replayed"]
        instant += timedelta(seconds=1)
        retry = client.post(path, headers=headers, json=payload)
        assert retry.status_code == 200 and retry.json()["replayed"]
        assert len(store["questionnaires"]) == len(store["onboarding_submissions"]) == 1
