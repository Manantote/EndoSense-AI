# API contract proposal

**Status:** Proposed contract for team approval; endpoints are not implemented. Use HTTPS and `/api/v1`. Supabase Auth owns registration, login, email verification and password recovery. Do not duplicate those endpoints in FastAPI.

## Identity and conventions

The frontend uses Supabase Auth SDK for `signUp`, `signInWithPassword`, email verification links/OTP, refresh and password reset. It sends the Supabase access token as `Authorization: Bearer <access-token>` to FastAPI. FastAPI validates signature/issuer/audience/expiry using the configured Supabase signing keys, derives `sub` as the authenticated UUID, and checks owner or explicitly granted clinician scope on each request. Never trust `user_id` in a request body or query for authorization. Supabase RLS separately limits direct client calls. Keep service-role keys on the server only.

JSON uses ISO-8601 dates/timestamps. `null` means unknown/not provided; do not replace it with zero, a normal value or an inferred wearable. Return `400` for invalid input, `401` for missing/invalid identity, `403` for unauthorized scope, `404` for absent resources, `409` for uniqueness/version conflict, and `422` for schema validation. Standard error envelope: `{ "error": { "code": "...", "message": "...", "request_id": "..." } }`; messages contain no health payloads or secrets. Pagination and rate limits are pending.

## Proposed endpoint groups

| Method and path | Purpose and contract |
| --- | --- |
| `GET /api/v1/me` | Return authenticated user UUID and minimal account/profile state. |
| `GET /api/v1/patient/profile` | Read own profile, saved goal preferences and onboarding checkpoint. |
| `PUT /api/v1/patient/profile` | Update own allowed profile fields/preferences. Server derives owner from token. |
| `PUT /api/v1/patient/onboarding` | Save checkpoint and answers after auth; `step`, `schema_version`, partial `answers`; server validates and persists progress. No browser storage for health data. |
| `POST /api/v1/questionnaires` | Submit one of `basic_onboarding`, `daily_checkin`, `historical_assessment` with `questionnaire_version`, `schema_version`, optional covered period and answer object. Returns immutable response ID and submission time. |
| `GET /api/v1/questionnaires/{id}` | Read own questionnaire response; definitions/time period must remain available for interpretation. |
| `GET /api/v1/patient/daily-logs?from=&to=` | Read own daily logs; dates are local calendar dates, absent entries remain absent. |
| `PUT /api/v1/patient/daily-logs/{date}` | Upsert one daily entry keyed by authenticated user and date. Nullable field values represent unanswered items. |
| `GET /api/v1/patient/cycles` / `POST /api/v1/patient/cycles` | Read or record reported menstrual cycle events; do not fabricate predictions. |
| `GET /api/v1/patient/wearables?from=&to=` | Read own imported records with source/provenance. Imports require trusted, explicit source. |
| `GET /api/v1/patient/summary?from=&to=` | Deterministic statistical summary from available patient data; response states coverage, missingness and method. |
| `POST /api/v1/patient/assessment-summary` | Produce descriptive symptom summary from user-entered answers. No unvalidated medical diagnosis/score. |
| `POST /api/v1/patient/reports` | Generate report for a specified period. Response includes private report ID and expiring download mechanism, never a public storage URL. |
| `POST /api/v1/patient/reports/{id}/sharing` | Grant scoped/time-limited clinician access, recording separate sharing consent; revoke endpoint required. |
| `GET /api/v1/patient/consents` / `POST /api/v1/patient/consents` | Read consent history and append a versioned choice for separate purposes: privacy terms, research, report sharing. Research opt-in is optional and independent. |
| `POST /api/v1/clinician/shared-reports/{id}/feedback` | Authorized clinician submits feedback only within a patient-authorized share; status and verification are auditable. |
| `POST /api/v1/research/demo-classifications` | Research-only endpoint, restricted role and compatible dataset schema. Never invoke automatically in normal patient dashboard. Output explicitly marked experimental. |

## Security and operational rules

Health writes are authenticated and server validated. The final design must decide which low-risk owner-scoped reads/writes may go directly through Supabase RLS versus FastAPI; cross-boundary writes and all derived/clinical/research operations go through trusted server paths. Minimize response fields, set cache controls to private/no-store for sensitive routes, use request IDs, and audit privileged access without copying health content into logs. Rate limiting, idempotency, API pagination and report storage policy require implementation decisions.

No migration or API behavior is implemented as part of this document proposal.
