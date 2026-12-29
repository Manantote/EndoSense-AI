# PR #9 Verification Evidence

**Branch:** `feature/patient-experience-finalization`  
**Pull Request:** https://github.com/Manantote/EndoSense-AI/pull/9  
**Date:** 2026-12-29

---

## 1. Corrections Implemented for PR #9

1. **Versioned migrations & hosted reconciliation** (`20261229000100_task7_patient_safeguards_and_calendar.sql`, `20261229000200_single_onboarding_and_symptom_confirmation.sql`, [`docs/database_reconciliation.md`](database_reconciliation.md)):
   - Converted manually applied Task 7 safeguards and calendar timezone patch into an idempotent versioned migration.
   - Documented hosted timestamp drift (`20261222073012_endosense_v2` vs repo `20261221000100_endosense_v2.sql`). **No new unreviewed migration was applied to hosted Supabase.**
2. **Database-level single initial onboarding completion**:
   - Partial unique index `questionnaires_single_basic_onboarding_uidx` on `(user_id) WHERE kind = 'basic_onboarding'`.
   - Unique index `onboarding_submissions_single_user_uidx` on `(user_id)` + FK covering index on `(questionnaire_id)`.
   - Per-user advisory transaction lock (`hashtextextended(v_user_id::text, 0)`) in `complete_onboarding_v2_internal` rejecting different idempotency keys after completion with `23505`.
   - `prevent_completed_draft` trigger rejecting stale draft writes after completion with `23505`.
   - Precondition check confirms 0 duplicate records on hosted DB before applying.
3. **FastAPI ↔ PostgreSQL validation parity**:
   - Shared fixture file [`supabase/tests/validation_parity_fixtures.json`](../supabase/tests/validation_parity_fixtures.json) tested identically by FastAPI (`pytest`) and PostgreSQL (`check_basic_answers_v1()`).
   - Matrix documented in [`docs/questionnaire_validation_matrix.md`](questionnaire_validation_matrix.md).
4. **Ambiguous empty symptom arrays & pain denominators fixed**:
   - Added nullable `daily_logs.symptoms_confirmed boolean null` (zero backfill — legacy empty arrays stay unconfirmed).
   - `CheckInDialog`, `ReportDialog`, `apiClient`, and `healthAnalytics` now distinguish:
     - `NULL` → `"Not recorded"`
     - `[]` + `symptoms_confirmed = true` → `"No symptoms reported"`
     - `[]` + `symptoms_confirmed = NULL` (legacy) → `"Symptom information unavailable"`
     - Non-empty → selected symptom labels
     - Missing day → `"No check-in recorded"`
   - Pain summary reports `"Pain reported on X of Y answered days. Z days have no recorded answer."`
5. **Automated CI workflow** ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)):
   - Runs isolated `backend` (Python 3.12), `database` (PostgreSQL 17 service container), and `frontend` (Node 22) jobs on PRs and pushes with `permissions: contents: read` and zero hosted credentials.

---

## 2. Actual Executed Test Results

| Category | Result | Status | Environment / Notes |
| --- | --- | --- | --- |
| Backend `pytest -v --tb=short` | **58 passed, 0 failed** (1 warning) | **PASSED** | Local Python 3.12.9 (`test_api`, `test_schemas`, `test_security`, `test_single_onboarding`, `test_validation_parity`) |
| Shared validation parity (FastAPI) | **17 / 17** | **PASSED** | `supabase/tests/validation_parity_fixtures.json` |
| Shared validation parity (PostgreSQL) | **17 / 17** | **PASSED** | In-memory PostgreSQL via PGlite |
| Fresh 4-migration chain + idempotent re-run | **PASS** | **PASSED** | PGlite (`20261215000100` → `20261221000100` → `20261229000100` → `20261229000200`) |
| Upgrade path preserving legacy ambiguous rows | **PASS** | **PASSED** | PGlite (`task7_patient_safeguards.sql` + `task7_calendar.sql` + legacy `symptoms='{}'` row upgraded cleanly) |
| SQL suites (`rls_regression`, `task7_safeguards`, `task7_calendar`, `single_onboarding_and_symptoms`) | **4 / 4 suites passed** | **PASSED** | Includes populated two-account RLS, consent withdrawal eligibility, different-key completion rejection, stale draft rejection, `symptoms_confirmed` constraints |
| Frontend `typecheck` (`tsc -b`) | **0 errors** | **PASSED** | Local Node v24.12.0 |
| Frontend `lint` (`eslint .`) | **0 errors, 0 warnings** | **PASSED** | Local Node v24.12.0 |
| Frontend `vitest run --maxWorkers=1` | **8 / 8 files, 43 / 43 tests passed** | **PASSED** | Includes `ReportDialog.test.tsx`, `CheckInDialog.test.tsx`, `healthAnalytics.test.ts` (note initial test run had 1 selector collision in `ReportDialog.test.tsx`, fixed and re-verified) |
| Frontend `vite build` | **0 errors (`886ms`)** | **PASSED** | Production bundle built cleanly (standard Vite chunk-size info warning) |
| Hosted Supabase read-only metadata audit | **PASS** | **PASSED** | Confirmed `hysjexmyiylncjcxyhoh`: `patient_descriptive_only` is `RESTRICTIVE`, `duplicate_basic_onboarding_users = 0`, 10 auth users, 6 profiles/submissions |
| Local native PostgreSQL 18.4 cluster | **Blocked** | **BLOCKED** | Windows Application Control blocked `dict_snowball.dll` during `initdb`. Substituted with PGlite locally; CI workflow runs real `postgres:17` on `ubuntu-latest`. |
| Hosted two-account live HTTP write/concurrency test | **Not run in this turn** | **BLOCKED** | Requires two confirmed disposable fictional `@example.com` passwords via local env vars + approved deployment of `20261229000200`. |
| Live Chromium E2E screenshots (this turn) | **Not run in this turn** | **NOT RUN** | Earlier PR #9 runs executed mocked Chrome E2E (`15 passed`); no new hosted mutation run performed. |

---

## 3. Intentionally Disabled Features (Preserved)
- Historical assessment questionnaire submission (UI preview remains disabled pending approved dataset feature list).
- ML prediction, endometriosis risk scores, experimental patient-facing screening results (`patient_descriptive_only` `RESTRICTIVE` RLS active).
- Research exports & automatic retraining (`current_research_participants` is `service_role`-only and empty for withdrawn users).

---

## 4. Deployment Steps Still Required After PR #9 Review
1. Confirm GitHub Actions CI passes on `postgres:17`, Python 3.12, and Node 22.
2. Back up / verify PITR on hosted Supabase `hysjexmyiylncjcxyhoh`.
3. Do **not** re-run `20261215000100`, `20261221000100`, or Task 7 manual scripts blindly; apply **`20261229000200_single_onboarding_and_symptom_confirmation.sql`** through the approved review process.
4. Enable **Leaked Password Protection** in Supabase Dashboard → Authentication → Password Security (advisor `WARN`).
