# Frontend ↔ Backend Integration Plan (Stage B Blueprint)

**Branch:** `feature/patient-onboarding-integration` (branched locally from `origin/feature/supabase-auth-integration` at `2abec95`).  
**Status:** **Stage A complete — waiting for PR #6 contract approval before executing Stage B code changes.** Do not connect unapproved endpoints to the shared frontend branch before team sign-off.

---

## 1. Branch & PR Merge Strategy

1. **PR A — `docs/questionnaire-data-contract` (PR #6)** → merge first once Manan/team confirm goal field shape, family history key, requiredness, and ML leakage notes.
2. **PR B — `feature/endosense-database` → `main`** → DB V2 migration (`20261221000100_endosense_v2.sql`, already applied to dev `hysjexmyiylncjcxyhoh`), FastAPI backend, RLS regression suite, and handover docs.
3. **PR C — `feature/supabase-auth-integration` → `main`** → Real Supabase Auth UI, `AuthProvider`, `ProtectedRoute`, `AuthCallback`, `PasswordReset`.
4. **PR D — `feature/patient-onboarding-integration` → `main`** → Merges PR B's API contract with PR C's auth shell and wires Onboarding + Dashboard to FastAPI.

To develop Stage B safely in parallel without touching `feature/endosense-database`:
```powershell
# Run only when starting Stage B (inside your chosen parent folder)
git worktree add ../EndoSenseAI-frontend feature/patient-onboarding-integration
```

---

## 2. File-by-File Stage B Wiring Plan

### Environment & API Client
1. Add `frontend/.env.example` entry `VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1` and local gitignored `frontend/.env` with `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_API_BASE_URL`.
2. Create `frontend/src/services/apiClient.ts`:
   - Reads current `session.access_token` from Supabase client.
   - Attaches `Authorization: Bearer <token>` and `Content-Type: application/json`.
   - Never sends `user_id` in bodies or queries.
   - Parses standard error envelope `{ error: { code, message, request_id } }`.
   - Handles `401` by calling `supabase.auth.refreshSession()` once, retrying once, then signing out and clearing in-memory state.

### Auth & Routing (`frontend/src/App.tsx`)
3. Keep `AuthenticationExperience`, `AuthCallback`, `PasswordReset`, `ProtectedRoute`, and `AuthProvider` intact (all Botanical Liquid Glass animations preserved!).
4. Replace placeholder `AuthenticatedEntry` with a session-aware router that calls `GET /api/v1/me`:
   - `onboarding_status === 'completed'` → `/dashboard`
   - `onboarding_status === 'not_started' | 'in_progress'` → `/onboarding` (resuming saved `current_step`)

### Onboarding Integration (`frontend/src/pages/onboarding/OnboardingFlow.tsx`)
5. **Remove silent defaults** in `frontend/src/types/onboarding.ts`:
   - `cycleLengthDays: '28'` → `''`
   - `flowLevel: 'Moderate'` → `''`
6. **Split `ageOrDob` cleanly** into either `age_years` (integer) OR `date_of_birth` (`YYYY-MM-DD`) — never synthesize a DOB from age.
7. **Add missing approved steps** using existing `OnboardingLayout` + `GlassCard` styles:
   - `consent` step: mandatory privacy/terms acknowledgement + **separate optional research toggle** (default unselected, never auto-granted).
   - `goals` step: `Track My Health` (`tracking`), `Assess My Symptoms` (`assessment`), or `Track and Assess` (`both`).
8. **Replace `onboardingStorage.ts`** (`localStorage` / `sessionStorage`) with server calls:
   - Mount → `GET /api/v1/patient/onboarding` to hydrate draft & step.
   - Step save → debounced/on-next `PUT /api/v1/patient/onboarding` with abort/sequence guard to prevent stale requests overwriting newer answers.
   - Final submit → `POST /api/v1/patient/onboarding/complete` with a per-attempt UUID `idempotency_key`. Only navigate to `CompleteStep` after HTTP `200` confirmation.
   - Keep zero health answers in `localStorage` or `sessionStorage`.

### Personalized Dashboard (`frontend/src/pages/patient/Dashboard.tsx`)
9. Remove hardcoded `"Anaya"`, `fictionalCycleStart`, `initialEntries`, and demo sleep/heart-rate numbers from production render paths (keep mock data isolated in test fixtures).
10. Load real authenticated state on mount:
    - `GET /api/v1/patient/profile` → greeting, `display_name`, `goal_preference`
    - `GET /api/v1/patient/daily-logs?from=<30d>&to=<today>&limit=31` → hero status, 7-day/30-day charts (`connectNulls={false}` so `null` leaves gaps!), observations
    - `GET /api/v1/patient/cycles` → latest cycle start & elapsed day (show empty state if none)
    - `GET /api/v1/patient/wearables` → show real imported rows or `"No wearable connected"`
    - `CheckInDialog` submit → `PUT /api/v1/patient/daily-logs/{local_yyyy_mm_dd}` (never `.toISOString().slice(0,10)`!)
    - Goal-specific cards (`tracking`, `assessment`, `both`) with clear `"Assessment pending ML validation"` state where applicable.
11. Clear all in-memory patient state immediately on sign-out or account switch.

---

## 3. Stage B End-to-End Verification Checklist (Playwright + Live API)

- Scenario A: New fictional patient signup → email verification → sign-in → privacy accept + research decline → draft save + refresh resume → goal select → atomic submit → personalized dashboard.
- Scenario B: Returning patient sign-out → sign-in → skips onboarding → sees saved data.
- Scenario C: Daily check-in create, refresh, edit same date, `null` pain vs `0` pain, no duplicate rows.
- Scenario D: Two-account Patient A / Patient B isolation (read/update/delete blocked, forged `user_id` rejected `422`, state cleared on account switch).
- Scenario E: Error states (`401`, `409`, `422`, offline, backend unavailable, concurrent submit retry).
- Scenario F: Responsive/UI regression (`1440×900`, `1366×768`, `768×1024`, `390×844`, `360×800`, light/dark/system, reduced motion, keyboard nav).
