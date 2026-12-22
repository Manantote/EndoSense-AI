"""Live two-account Supabase Auth + FastAPI + RLS verification script.

Usage (PowerShell, using fictional test accounts ONLY):

    $env:API_BASE_URL = "http://127.0.0.1:8000/api/v1"
    $env:SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co"
    $env:SUPABASE_PUBLISHABLE_KEY = "sb_publishable_YOUR_KEY"
    $env:TEST_USER_A_EMAIL = "fictional-a@example.com"
    $env:TEST_USER_A_PASSWORD = "..."
    $env:TEST_USER_B_EMAIL = "fictional-b@example.com"
    $env:TEST_USER_B_PASSWORD = "..."
    backend\\.venv\\Scripts\\python.exe backend\\scripts\\verify_live_supabase.py

Never hardcode credentials, never use a service_role key, and never print
access tokens or health payloads.
"""

from __future__ import annotations

import os
import sys
import uuid
from datetime import date, timedelta

import httpx


def _require_env(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        print(f"MISSING ENV VAR: {name}")
        sys.exit(2)
    return value


def _sign_in(supabase_url: str, publishable_key: str, email: str, password: str) -> tuple[str, str]:
    resp = httpx.post(
        f"{supabase_url.rstrip('/')}/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": publishable_key, "Content-Type": "application/json"},
        json={"email": email, "password": password},
        timeout=15.0,
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Supabase sign-in failed with HTTP {resp.status_code}")
    data = resp.json()
    return data["access_token"], data["user"]["id"]


def _check(name: str, condition: bool, detail: str = "") -> bool:
    status = "PASS" if condition else "FAIL"
    suffix = f" ({detail})" if detail else ""
    print(f"[{status}] {name}{suffix}")
    return condition


def main() -> int:
    api_base = os.environ.get("API_BASE_URL", "http://127.0.0.1:8000/api/v1").rstrip("/")
    supabase_url = _require_env("SUPABASE_URL").rstrip("/")
    pub_key = _require_env("SUPABASE_PUBLISHABLE_KEY")
    email_a = _require_env("TEST_USER_A_EMAIL")
    pass_a = _require_env("TEST_USER_A_PASSWORD")
    email_b = _require_env("TEST_USER_B_EMAIL")
    pass_b = _require_env("TEST_USER_B_PASSWORD")

    if "service_role" in pub_key.lower() or pub_key.startswith("sb_secret_"):
        print("ABORT: Do not pass a secret or service_role key to this script.")
        return 2

    run_tag = uuid.uuid4().hex[:10]
    today = date.today()
    log_date_str = (today - timedelta(days=1)).isoformat()
    cycle_date_str = (today - timedelta(days=14)).isoformat()

    results: list[bool] = []
    client = httpx.Client(timeout=15.0)

    try:
        # 1. Health check & unauthenticated rejection
        r = client.get(f"{api_base}/health")
        results.append(_check("Health endpoint reachable", r.status_code == 200, f"HTTP {r.status_code}"))

        for path in (
            "/me",
            "/patient/profile",
            "/patient/onboarding",
            "/patient/daily-logs",
            "/patient/cycles",
            "/patient/consents",
            "/questionnaires",
        ):
            r = client.get(f"{api_base}{path}")
            results.append(_check(f"Unauthenticated GET {path} rejected", r.status_code == 401, f"HTTP {r.status_code}"))

        # 2. Authenticate two fictional accounts (tokens kept in memory only)
        token_a, uid_a = _sign_in(supabase_url, pub_key, email_a, pass_a)
        token_b, uid_b = _sign_in(supabase_url, pub_key, email_b, pass_b)
        headers_a = {"Authorization": f"Bearer {token_a}", "Content-Type": "application/json"}
        headers_b = {"Authorization": f"Bearer {token_b}", "Content-Type": "application/json"}
        results.append(_check("Two distinct test users signed in", uid_a != uid_b))

        # 3. Identity & forged user_id rejection
        r = client.get(f"{api_base}/me", headers=headers_a)
        results.append(_check("GET /me returns User A UUID", r.status_code == 200 and r.json().get("user_id") == uid_a))

        r = client.put(
            f"{api_base}/patient/profile",
            headers=headers_a,
            json={"display_name": "Fictional A", "user_id": uid_b},
        )
        results.append(_check("Forged user_id rejected by API", r.status_code == 422, f"HTTP {r.status_code}"))

        # 4. Profile upsert create + update (verifies PostgREST on_conflict + column grants)
        r = client.put(
            f"{api_base}/patient/profile",
            headers=headers_a,
            json={"display_name": "Fictional A", "age_years": 25, "goal_preference": "Track and Assess"},
        )
        results.append(_check("PUT /patient/profile upsert create", r.status_code == 200, f"HTTP {r.status_code}"))

        r = client.put(
            f"{api_base}/patient/profile",
            headers=headers_a,
            json={"display_name": "Fictional A Updated", "goal_preference": "both"},
        )
        results.append(_check("PUT /patient/profile upsert update", r.status_code == 200 and r.json().get("display_name") == "Fictional A Updated", f"HTTP {r.status_code}"))

        # 5. Onboarding draft upsert
        r = client.put(
            f"{api_base}/patient/onboarding",
            headers=headers_a,
            json={"step": "menstrual", "answers": {"cycle_regularity": "regular"}, "skipped_question_ids": ["usual_cycle_length_days"]},
        )
        results.append(_check("PUT /patient/onboarding draft upsert", r.status_code == 200 and r.json().get("exists") is True, f"HTTP {r.status_code}"))

        # 6. Atomic & idempotent onboarding completion
        idem_key = f"live-check-{run_tag}"
        onb_payload = {
            "idempotency_key": idem_key,
            "display_name": "Fictional A",
            "age_years": 25,
            "timezone": "Asia/Kolkata",
            "goal_preference": "both",
            "questionnaire_version": "v1",
            "schema_version": "v1",
            "answers": {"cycle_regularity": "regular"},
            "skipped_question_ids": ["usual_cycle_length_days"],
            "terms_privacy_accepted": True,
            "terms_policy_version": "v1",
            "research_consent_decision": "declined",
            "research_policy_version": "v1",
        }
        r1 = client.post(f"{api_base}/patient/onboarding/complete", headers=headers_a, json=onb_payload)
        results.append(_check("POST /patient/onboarding/complete", r1.status_code == 200 and r1.json().get("onboarding_status") == "completed", f"HTTP {r1.status_code}"))
        qid_a = r1.json().get("questionnaire_id") if r1.status_code == 200 else None

        r2 = client.post(f"{api_base}/patient/onboarding/complete", headers=headers_a, json=onb_payload)
        results.append(_check("Onboarding retry is idempotent", r2.status_code == 200 and r2.json().get("replayed") is True and r2.json().get("questionnaire_id") == qid_a, f"HTTP {r2.status_code}"))

        conflict_payload = dict(onb_payload, goal_preference="tracking")
        r3 = client.post(f"{api_base}/patient/onboarding/complete", headers=headers_a, json=conflict_payload)
        results.append(_check("Onboarding conflicting key returns 409", r3.status_code == 409, f"HTTP {r3.status_code}"))

        # 7. Daily log upsert: NULL pain vs 0 pain, Medium -> moderate
        r = client.put(
            f"{api_base}/patient/daily-logs/{log_date_str}",
            headers=headers_a,
            json={"pelvic_pain": None, "bleeding": "Medium", "fatigue_level": "Mild"},
        )
        ok_null = r.status_code == 200 and r.json().get("pelvic_pain") is None and r.json().get("bleeding") == "moderate"
        results.append(_check("Daily log preserves NULL pain & maps Medium->moderate", ok_null, f"HTTP {r.status_code}"))
        log_id_a = r.json().get("id") if r.status_code == 200 else None

        r = client.put(
            f"{api_base}/patient/daily-logs/{log_date_str}",
            headers=headers_a,
            json={"pelvic_pain": 0, "bleeding": "Light", "fatigue_level": "None"},
        )
        ok_zero = r.status_code == 200 and r.json().get("pelvic_pain") == 0 and r.json().get("bleeding") == "light"
        results.append(_check("Daily log upsert updates NULL->0 distinctly", ok_zero, f"HTTP {r.status_code}"))

        # 8. Menstrual cycle create (ignore 409 if rerun on same day)
        r = client.post(
            f"{api_base}/patient/cycles",
            headers=headers_a,
            json={"start_date": cycle_date_str, "flow": "Light", "notes": f"fictional-{run_tag}"},
        )
        results.append(_check("POST /patient/cycles", r.status_code in (201, 409), f"HTTP {r.status_code}"))
        cycle_id_a = r.json().get("id") if r.status_code == 201 else None

        # 9. Append-only consent
        r = client.post(
            f"{api_base}/patient/consents",
            headers=headers_a,
            json={"purpose": "research", "decision": "withdrawn", "policy_version": "v1", "idempotency_key": f"w-{run_tag}"},
        )
        results.append(_check("POST /patient/consents append withdrawal", r.status_code == 201, f"HTTP {r.status_code}"))

        # 10. Cross-user isolation checks (User B cannot read, update, or delete User A's rows)
        if qid_a:
            r = client.get(f"{api_base}/questionnaires/{qid_a}", headers=headers_b)
            results.append(_check("User B cannot read User A questionnaire", r.status_code == 404, f"HTTP {r.status_code}"))

        r = client.get(f"{api_base}/patient/daily-logs", headers=headers_b)
        b_log_ids = {row.get("id") for row in (r.json() if r.status_code == 200 else [])}
        results.append(_check("User B cannot list User A daily logs", r.status_code == 200 and log_id_a not in b_log_ids))

        pg_headers_b = {"apikey": pub_key, "Authorization": f"Bearer {token_b}", "Content-Type": "application/json", "Prefer": "return=representation"}
        if log_id_a:
            r = client.patch(f"{supabase_url}/rest/v1/daily_logs", headers=pg_headers_b, params={"id": f"eq.{log_id_a}"}, json={"pelvic_pain": 9})
            results.append(_check("User B cannot PATCH User A daily log via PostgREST", r.status_code == 200 and r.json() == [], f"HTTP {r.status_code}"))
            r = client.delete(f"{supabase_url}/rest/v1/daily_logs", headers=pg_headers_b, params={"id": f"eq.{log_id_a}"})
            results.append(_check("User B cannot DELETE User A daily log via PostgREST", r.status_code == 200 and r.json() == [], f"HTTP {r.status_code}"))

        if cycle_id_a:
            r = client.delete(f"{supabase_url}/rest/v1/menstrual_cycles", headers=pg_headers_b, params={"id": f"eq.{cycle_id_a}"})
            results.append(_check("User B cannot DELETE User A cycle via PostgREST", r.status_code == 200 and r.json() == [], f"HTTP {r.status_code}"))

        # 11. Immutability: User A cannot delete own questionnaire or consent record
        pg_headers_a = {"apikey": pub_key, "Authorization": f"Bearer {token_a}", "Prefer": "return=representation"}
        if qid_a:
            r = client.delete(f"{supabase_url}/rest/v1/questionnaires", headers=pg_headers_a, params={"id": f"eq.{qid_a}"})
            results.append(_check("User A cannot DELETE own questionnaire (immutable)", r.status_code in (401, 403), f"HTTP {r.status_code}"))
        r = client.delete(f"{supabase_url}/rest/v1/consent_records", headers=pg_headers_a, params={"user_id": f"eq.{uid_a}"})
        results.append(_check("User A cannot DELETE own consent_records (append-only)", r.status_code in (401, 403), f"HTTP {r.status_code}"))

    finally:
        client.close()

    passed = sum(1 for ok in results if ok)
    total = len(results)
    print(f"\nSUMMARY: {passed}/{total} checks passed.")
    return 0 if passed == total else 1


if __name__ == "__main__":
    raise SystemExit(main())
