# API Contract — EndoSense AI (`/api/v1`)

**Status:** Core patient onboarding, profile, questionnaire, consent, cycle, daily symptom log, and wearable read endpoints are **implemented** in [`backend/app/`](../backend/app/) using FastAPI + Supabase Auth JWT validation + RLS-scoped PostgREST/RPC calls. Clinician sharing, report PDF generation, and experimental research endpoints remain planned future work.

## Authentication & Conventions

- Single identity system: **Supabase Auth** owns sign-up, login, email verification, refresh, and password reset.
- Clients send `Authorization: Bearer <supabase_access_token>`.
- FastAPI verifies signature, algorithm (`ES256`/`RS256`/`EdDSA` via JWKS with rotation caching, legacy `HS256`, or `/auth/v1/user`), issuer, audience (`authenticated`), expiry, and subject UUID.
- Client-supplied `user_id` or protected fields (`onboarding_status`, etc.) are rejected (`422` via `extra="forbid"`).
- Every patient database call forwards the caller's verified JWT so PostgreSQL RLS remains enforced.
- Sensitive routes return `Cache-Control: private, no-store` and `X-Request-ID`.
- Standard error envelope:

```json
{
  "error": {
    "code": "conflict",
    "message": "Resource conflicts with an existing record or idempotency key.",
    "request_id": "7d1a4c9e-..."
  }
}
```

## Implemented Endpoints

| Method & Path | Auth | Purpose | Status Codes |
| --- | --- | --- | --- |
| `GET /api/v1/health` | Public | Local health check | `200` |
| `GET /api/v1/me` | Bearer JWT | Verified user UUID & onboarding summary | `200`, `401` |
| `GET /api/v1/patient/profile` | Bearer JWT | Read own profile & goal preference | `200`, `401`, `404` |
| `PUT /api/v1/patient/profile` | Bearer JWT | Create/update editable profile fields & goal preference | `200`, `400`, `401`, `422` |
| `GET /api/v1/patient/onboarding` | Bearer JWT | Retrieve saved server-side onboarding draft | `200`, `401` |
| `PUT /api/v1/patient/onboarding` | Bearer JWT | Save a versioned onboarding checkpoint | `200`, `401`, `409`, `422` |
| `POST /api/v1/patient/onboarding/complete` | Bearer JWT | Atomic & idempotent final onboarding transaction | `200`, `400`, `401`, `409`, `422` |
| `POST /api/v1/questionnaires` | Bearer JWT | Submit basic_onboarding v1 only | `201`, `401`, `409`, `422` |
| `GET /api/v1/questionnaires?kind=&limit=&offset=` | Bearer JWT | List own questionnaire history | `200`, `401` |
| `GET /api/v1/questionnaires/{id}` | Bearer JWT | Read single owned questionnaire | `200`, `401`, `404` |
| `GET /api/v1/patient/daily-logs?from=&to=&limit=&offset=` | Bearer JWT | Read own daily logs (sparse local calendar dates) | `200`, `400`, `401` |
| `PUT /api/v1/patient/daily-logs/{YYYY-MM-DD}` | Bearer JWT | Upsert one daily log (nullable pain, canonical enums) | `200`, `400`, `401`, `422` |
| `GET /api/v1/patient/cycles?from=&to=&limit=&offset=` | Bearer JWT | List own reported menstrual cycles | `200`, `400`, `401` |
| `POST /api/v1/patient/cycles` | Bearer JWT | Create reported menstrual cycle event | `201`, `400`, `401`, `409`, `422` |
| `GET /api/v1/patient/consents?purpose=&limit=&offset=` | Bearer JWT | Read append-only consent & withdrawal history | `200`, `401` |
| `POST /api/v1/patient/consents` | Bearer JWT | Append new versioned consent choice | `201`, `401`, `409`, `422` |
| `GET /api/v1/patient/wearables?from=&to=&limit=&offset=` | Bearer JWT | Read own imported wearable records | `200`, `400`, `401` |

## Patient validation and consent

- New questionnaires support `basic_onboarding` with questionnaire and schema versions `v1`. Read-only history keeps original versions. Daily records use the daily log endpoint. Historical assessment collection awaits an approved definition. Existing v1 skip IDs can include unvisited questions and must not be interpreted as deliberate refusals.
- Onboarding draft GET includes `compatible`. A false value blocks editing and final submission while preserving the original record. The API validates current answer IDs, unique disjoint skips, parent choices, ranges, duplicate dates and flow values. Draft profile fields stay out of final answers.
- The browser sends `X-UTC-Offset-Minutes` (minutes east of UTC, −720 through 840). Without it the API uses UTC. This is a calendar convention for input validation only. The hosted onboarding wrapper uses the browser-supplied time zone when PostgreSQL recognizes it, with UTC as fallback. The setting is scoped to the function call.
- Research permission requires a unique latest research grant under policy `v1`, ordered by server capture time. Missing, ambiguous, declined, withdrawn, unknown-version and unavailable decisions do not establish permission. Withdrawal appends a research event, independent of report sharing and ordinary access. Never infer permission from a draft. No export or research process is enabled by this endpoint.
- The hosted database uses `supabase/review/task7_patient_safeguards.sql` followed by `supabase/review/task7_calendar.sql`, applied manually. It limits patient reads to owned, recorded, non-demo descriptive or statistical summaries without a score. It provides a service-only view of current participants. A future research job must check eligibility at use time. Policy approval, handling prior exports, and approval of any patient-facing output remain team decisions.

## Saving and retrying patient records

- Daily log PUT merges supplied fields. Omission preserves the stored value. Explicit null clears it. Zero pain is a recorded answer. A null symptom list means unanswered, while new explicit “None of these” answers use `[]`. Older empty lists may be ambiguous. Empty objects and all-null creates return 422. A patient may clear the last answer on an existing row.
- Draft PUT saves a full checkpoint. For the first insert send `expected_updated_at: null`. For subsequent saves copy the exact `updated_at` from the latest successful draft GET or PUT. An existing draft cannot be overwritten without its revision. On 409 pause edits and reload the current state. The draft supplies the in-progress step for `/me`.
- Completion accepts the same revision field. Older clients may omit it on completion. One initial completion per patient is supported. Retrying the same content with a different client key replays the original result. A different payload conflicts. The API echoes the caller's key and uses a stable per-account operation key in the database. New questionnaire versions require a separate workflow.
- The local API serializes draft creation and completion within one process. The database independently checks draft update timestamps and serializes completion calls using the operation key. A database transaction covering both draft and completion operations is still needed for strict ordering across multiple API workers or direct database writers.

## Fictional Request / Response Examples

### Complete Onboarding (`POST /api/v1/patient/onboarding/complete`)

Request:
```json
{
  "idempotency_key": "onb-fictional-0001",
  "display_name": "Anaya",
  "age_years": 25,
  "height_cm": 161,
  "weight_kg": 56,
  "timezone": "Asia/Kolkata",
  "goal_preference": "both",
  "questionnaire_version": "v1",
  "schema_version": "v1",
  "answers": {
    "menarche_age_years": 12,
    "cycle_regularity": "Yes",
    "usual_period_duration_category": "5 days"
  },
  "skipped_question_ids": ["usual_cycle_length_days"],
  "terms_privacy_accepted": true,
  "terms_policy_version": "v1",
  "research_consent_decision": "declined",
  "research_policy_version": "v1",
  "last_period_start_date": "2026-12-05",
  "usual_flow": "Medium"
}
```

Response (`200 OK`):
```json
{
  "status": "completed",
  "onboarding_status": "completed",
  "onboarding_completed_at": "2026-12-21T09:00:00Z",
  "goal_preference": "both",
  "questionnaire_id": "2c8b2c4c-8d14-4d0e-9b70-000000000001",
  "initial_cycle_id": "6f32b6d9-2f4b-4b64-9d88-000000000002",
  "idempotency_key": "onb-fictional-0001",
  "replayed": false
}
```

### Daily Check-In (`PUT /api/v1/patient/daily-logs/2026-12-20`)

Request (pain skipped, UI `"Medium"` bleeding auto-mapped to `"moderate"`):
```json
{
  "pelvic_pain": null,
  "bleeding": "Medium",
  "fatigue_level": "Mild",
  "symptoms": ["Cramps", "Bloating"],
  "daily_impact": "A little",
  "medication_taken": "Prefer not to answer"
}
```

Response (`200 OK`):
```json
{
  "id": "b1a6e98a-0000-4000-8000-000000000010",
  "log_date": "2026-12-20",
  "pelvic_pain": null,
  "bleeding": "moderate",
  "fatigue_level": "mild",
  "fatigue": null,
  "period_started": null,
  "symptoms": ["cramps", "bloating"],
  "daily_impact": "a_little",
  "medication_taken": "prefer_not_to_answer",
  "created_at": "2026-12-21T09:00:00Z",
  "updated_at": "2026-12-21T09:00:00Z"
}
```

## Planned Future Endpoints (Not Yet Implemented)

- `GET /api/v1/patient/summary?from=&to=` — deterministic statistical summaries
- `POST /api/v1/patient/assessment-summary` — descriptive symptom summaries
- `POST /api/v1/patient/reports` & `/sharing` — private PDF reports & expiring clinician shares
- `POST /api/v1/clinician/shared-reports/{id}/feedback` — scoped clinician feedback
- `POST /api/v1/research/demo-classifications` — isolated research-only inference
