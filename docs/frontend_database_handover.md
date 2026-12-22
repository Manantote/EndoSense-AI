# Frontend → Backend Database Integration Handover

**Audience:** Frontend teammates working on React/TypeScript/Vite (`frontend/`).  
**Base URL (local dev):** `http://127.0.0.1:8000/api/v1` (Swagger UI: `http://127.0.0.1:8000/docs`).  
**CORS allowed origins:** `http://127.0.0.1:5174`, `http://localhost:5174`, `http://127.0.0.1:5173`, `http://localhost:5173`.

## 1. Forwarding Supabase Access Tokens

After signing in with Supabase Auth (`session.access_token`), attach it to every FastAPI call:

```ts
const headers = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${session.access_token}`,
}
```

Never send `user_id` in request bodies or query strings — FastAPI extracts the verified user UUID from the JWT and enforces PostgreSQL Row Level Security (RLS).

## 2. Which Endpoint to Call & When

| User Action / Screen | Endpoint | Notes |
| --- | --- | --- |
| Immediately after sign-in | `GET /api/v1/me` | Check `onboarding_status` (`not_started`, `in_progress`, `completed`) and route to `/onboarding` or `/dashboard`. |
| Opening `/onboarding` | `GET /api/v1/patient/onboarding` | If `exists === true`, hydrate form state from `answers`, `current_step`, `skipped_question_ids`, `goal_preference`. |
| Clicking Next / editing onboarding step | `PUT /api/v1/patient/onboarding` | Persists partial progress server-side. **Replaces `sessionStorage`.** |
| Accepting privacy / toggling optional research | `POST /api/v1/patient/consents` | Append-only; separate `purpose: "terms_privacy"` and `"research"`. Never auto-grant research. |
| Final onboarding submit | `POST /api/v1/patient/onboarding/complete` | Send a stable UUID `idempotency_key` generated per attempt. Safe to retry on network errors (`replayed: true`). |
| Opening dashboard / settings | `GET /api/v1/patient/profile` | Returns `display_name`, `age_years` OR `date_of_birth`, `height_cm`, `weight_kg`, `goal_preference`. |
| Updating profile or goal preference later | `PUT /api/v1/patient/profile` | Only send editable fields (`display_name`, `goal_preference`, etc.). |
| Submitting a daily check-in | `PUT /api/v1/patient/daily-logs/{YYYY-MM-DD}` | Use the patient's **local** calendar date (never `.toISOString().slice(0,10)`!). |
| Loading pain trend chart (7 / 30 days) | `GET /api/v1/patient/daily-logs?from=...&to=...&limit=31` | Missing days are absent from array; `pelvic_pain: null` means skipped (leave chart gap, never plot as `0`). |
| Loading cycle overview | `GET /api/v1/patient/cycles` | Returns reported cycles only; do not assume 28-day cycle predictions. |
| Logging a new period start | `POST /api/v1/patient/cycles` | `end_date` is optional while period is ongoing. |
| Viewing consent history / withdrawing research | `GET /api/v1/patient/consents` / `POST /api/v1/patient/consents` | Append `decision: "withdrawn"` for `purpose: "research"`. Never overwrite old rows. |
| Optional historical assessment | `POST /api/v1/questionnaires` | Use `kind: "historical_assessment"`, `questionnaire_version: "v1"`, `schema_version: "v1"`. |

## 3. Canonical Enum Values & Conversions

| Field | Frontend UI Value | Canonical Backend/DB Value | API accepts UI label? |
| --- | --- | --- | --- |
| `goal_preference` | `Track My Health` / `Assess My Symptoms` / `Track and Assess` | `tracking` / `assessment` / `both` | **Yes** |
| `bleeding` | `None` / `Spotting` / `Light` / `Medium` / `Heavy` | `none` / `spotting` / `light` / `moderate` / `heavy` | **Yes** (`Medium` → `moderate`) |
| `fatigue_level` | `None` / `Mild` / `Moderate` / `Severe` | `none` / `mild` / `moderate` / `severe` | **Yes** |
| `daily_impact` | `None` / `A little` / `Some` / `A lot` | `none` / `a_little` / `some` / `a_lot` | **Yes** |
| `medication_taken` | `Yes` / `No` / `Prefer not to answer` | `yes` / `no` / `prefer_not_to_answer` | **Yes** |
| `symptoms` | `Cramps`, `Back pain`, `Bloating`, `Painful bowel movements`, `Painful urination`, `Nausea` | snake_case equivalents | **Yes** |
| `kind` | — | `basic_onboarding`, `daily_checkin`, `historical_assessment` | Exact only |

## 4. Important Frontend Fixes Needed (Out of Scope for Backend PR)

1. **Remove browser storage for health data:** Replace `endosense_onboarding_draft` (`sessionStorage`) and `endosense_onboarding_complete` (`localStorage`) in `frontend/src/services/onboardingStorage.ts` with `GET/PUT /api/v1/patient/onboarding` and `GET /api/v1/me`.
2. **Remove silent defaults in `initialOnboardingData` (`onboarding.ts`):**
   - Change `cycleLengthDays: '28'` → `''` (send `null` if blank).
   - Change `flowLevel: 'Moderate'` → `''` (send `null` if blank).
3. **Split `ageOrDob` input:** Send **either** `age_years` (integer) **or** `date_of_birth` (`YYYY-MM-DD`), never both and never invent a DOB from age.
4. **Error & expired session handling:**
   - Every error follows `{ error: { code, message, request_id } }`.
   - On `401` (`token_expired` / `invalid_token`): call `supabase.auth.refreshSession()` once, retry once, or sign out and redirect to `/auth/sign-in` while clearing in-memory health state.
   - On `409` (`conflict`): alert the user about duplicate date or conflicting submission key.
   - On `422` (`validation_error`): display `error.message` next to the form.
