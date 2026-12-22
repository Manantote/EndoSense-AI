# Database Compatibility Audit — EndoSense AI

**Status:** Completed read-only analysis of repository docs, frontend types/components, unmerged reference branches, and baseline SQL migration (`supabase/migrations/20261215000100_endosense.sql`).

**Inspected branch state:**
- Assigned branch: `feature/endosense-database` (commit `dda82b2`) synchronized safely with `origin/main` (commit `1e6f6a8`) via merge commit `6ed547f`.
- Reference-only branches (inspected read-only, **not merged**):
  - `origin/feature/supabase-auth-integration` (`2abec95`) — confirms real Supabase Auth integration (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `user_metadata.preferred_name`, bearer JWT).
  - `origin/docs/questionnaire-data-contract` (`8af40a4`) — draft questionnaire mapping confirming field boundaries and open decisions.

## 1. Compatibility Matrix — Onboarding & Patient Profile

| Frontend field | Screen / Source | Frontend type | Allowed frontend values | Required or optional | Existing DB column (`20261215000100`) | Existing PG type | Existing constraints | Required conversion | Recommended DB column | API field | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fullName` | Basic Info (`onboarding.ts`) | `string` | Non-empty text (1–80 chars in DB) | Required in UI | `profiles.display_name` | `text` | `length between 1 and 80` | Trim; empty string → `null` if omitted on draft | `profiles.display_name` | `display_name` | Existing (length check aligned) |
| `ageOrDob` | Basic Info (`onboarding.ts`) | `string` | Free text (`"24"` or `"DD / MM / YYYY"`) | Required in UI | None | — | — | **Do not parse ambiguous text into fabricated DOB.** Split cleanly: integer age → `age_years`; ISO date → `date_of_birth`. | `profiles.date_of_birth` (`date null`), `profiles.age_years` (`smallint null`) | `date_of_birth`, `age_years` | **New — inconsistency resolved** |
| `heightCm` | Basic Info (`onboarding.ts`) | `string` (number input) | 90–240 cm | Required in UI | None | — | — | Parse decimal string → numeric (`cm`); empty → `null` | `profiles.height_cm` (`numeric(5,2) null`) | `height_cm` | New |
| `weightKg` | Basic Info (`onboarding.ts`) | `string` (number input) | 25–250 kg | Required in UI | None | — | — | Parse decimal string → numeric (`kg`); empty → `null` | `profiles.weight_kg` (`numeric(5,2) null`) | `weight_kg` | New |
| *(missing in UI)* | Target workflow (`patient_workflow.md`) | — | Track My Health / Assess My Symptoms / Track and Assess | Required at completion | None | — | — | Map display label → canonical token | `profiles.goal_preference` (`text null`) | `goal_preference` (`'tracking' \| 'assessment' \| 'both'`) | New |
| *(missing in UI)* | Target workflow (`patient_workflow.md`) | — | IANA timezone string | Optional | None | — | — | Validate format / length | `profiles.timezone` (`text null`) | `timezone` | New |
| *(prototype flag)* | `onboardingStorage.ts` (`localStorage`) | `boolean` | `true` / `false` | System-managed | None | — | — | Replace browser flag with DB state | `profiles.onboarding_status`, `onboarding_step`, `onboarding_completed_at`, `onboarding_version` | Same | New (replaces `localStorage`) |
| *(prototype draft)* | `onboardingStorage.ts` (`sessionStorage`) | `Partial<OnboardingData>` | Partial JSON | System-managed | None | — | — | Replace `sessionStorage` with owner-scoped DB table | `onboarding_drafts` table | `/api/v1/patient/onboarding` | New (replaces `sessionStorage`) |

## 2. Compatibility Matrix — Menstrual History & Health Questions (`basic_onboarding` Questionnaire)

| Frontend field | Screen / Source | Frontend type | Allowed frontend values | Required or optional | Existing DB column | Existing PG type | Existing constraints | Required conversion | Recommended storage | API field | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `firstPeriodAge` | Menstrual History | `string` (number) | 7–25 years | Required in UI | `questionnaires.answers` | `jsonb` | non-empty object | Parse integer; empty → `null` | `questionnaires.answers.menarche_age_years` | `answers.menarche_age_years` | New validated key |
| `lastPeriodDate` | Menstrual History | `string` (`date`) | `YYYY-MM-DD` (local) | Required in UI | None | — | — | Validate ISO date, not in future; also record as cycle start only when explicitly submitted as cycle | `questionnaires.answers.last_period_start_date` + optional `menstrual_cycles` row | `answers.last_period_start_date` | New validated key + table |
| `periodDurationDays` | Menstrual History | `string` (select) | `'1-2 days'`, `'3-4 days'`, `'5 days'`, `'6-7 days'`, `'8+ days'` | Required in UI | None | — | — | **Category string, NOT numeric integer.** Preserve exact category or canonical slug. | `questionnaires.answers.usual_period_duration_category` | `answers.usual_period_duration_category` | New — type mismatch documented |
| `periodsRegular` | Menstrual History | `RegularityOption` | `'Yes'`, `'No'`, `'Sometimes'`, `''` | Required in UI | None | — | — | `''` → `null` (omitted); map `'Yes'`→`'regular'`, `'No'`→`'irregular'`, `'Sometimes'`→`'sometimes'` (accept UI labels on input) | `questionnaires.answers.cycle_regularity` | `answers.cycle_regularity` | New |
| `cycleLengthDays` | Menstrual History | `string` (number) | 15–90 days | Optional (conditional) | None | — | — | **Frontend currently defaults to `'28'`!** Backend must NOT invent `28`; empty → `null`. | `questionnaires.answers.usual_cycle_length_days` | `answers.usual_cycle_length_days` | New — default hazard documented |
| `flowLevel` | Menstrual History | `FlowLevel` | `'Light'`, `'Moderate'`, `'Heavy'`, `''` | Optional in UI | None | — | — | **Frontend currently defaults to `'Moderate'`!** Lowercase canonical enum `'light' \| 'moderate' \| 'heavy'`; empty → `null`. | `questionnaires.answers.usual_flow` | `answers.usual_flow` | New — default hazard documented |
| `diagnosedConditions` | Health Questions | `YesNoPrefer` | `'Yes'`, `'No'`, `'Prefer not to say'`, `''` | Optional | None | — | — | Canonical: `'yes' \| 'no' \| 'prefer_not_to_say'`; `''` → `null` | `questionnaires.answers.has_diagnosed_condition` | `answers.has_diagnosed_condition` | New |
| `diagnosedConditionsDetail` | Health Questions | `string` | Free text (conditional Yes) | Optional | None | — | — | Trim; empty → `null`. Sensitive free text — review minimization before clinical collection. | `questionnaires.answers.diagnosed_conditions_detail` | `answers.diagnosed_conditions_detail` | New |
| `takingMedications` | Health Questions | `YesNo` | `'Yes'`, `'No'`, `''` | Optional | None | — | — | Canonical: `'yes' \| 'no'`; `''` → `null` | `questionnaires.answers.taking_medications` | `answers.taking_medications` | New |
| `takingMedicationsDetail` | Health Questions | `string` | Free text (conditional Yes) | Optional | None | — | — | Trim; empty → `null`. Sensitive free text. | `questionnaires.answers.medications_detail` | `answers.medications_detail` | New |
| `familyHistory` | Health Questions | `YesNoPrefer` | `'Yes'`, `'No'`, `'Prefer not to say'`, `''` | Optional | None | — | — | Canonical: `'yes' \| 'no' \| 'prefer_not_to_say'`; `''` → `null` | `questionnaires.answers.family_history_reproductive` | `answers.family_history_reproductive` | New |
| `familyHistoryDetail` | Health Questions (`onboarding.ts`) | `string` | Free text (not rendered in UI yet) | Optional | None | — | — | Trim; empty → `null` | `questionnaires.answers.family_history_detail` | `answers.family_history_detail` | New (type exists in TS, unrendered) |
| `reproductiveStage` | Health Questions | `string` (select) | `'Regular menstruating'`, `'Trying to conceive'`, `'Pregnant'`, `'Postpartum'`, `'Perimenopause / Menopause'`, `'Prefer not to say'`, `''` | Optional | None | — | — | Canonical slugs: `'regular_menstruating'`, `'trying_to_conceive'`, `'pregnant'`, `'postpartum'`, `'perimenopause_menopause'`, `'prefer_not_to_say'`; `''` → `null` | `questionnaires.answers.reproductive_stage` | `answers.reproductive_stage` | New |

## 3. Compatibility Matrix — Daily Symptom Check-In (`daily_logs`)

| Frontend field | Source | Frontend type | Allowed frontend values | Required or optional | Existing DB column (`20261215000100`) | Existing PG type | Existing constraints | Required conversion | Recommended DB column | API field | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `date` | `health.ts` | `string` | `YYYY-MM-DD` local calendar date | Required | `daily_logs.log_date` | `date` | `NOT NULL`, `UNIQUE(user_id, log_date)` | Never convert through UTC `toISOString()` | `daily_logs.log_date` | `log_date` (path `{date}`) | Existing |
| `pain` | `health.ts` | `number \| null` | Integer `0–10` or `null` | Optional (skippable) | `daily_logs.pelvic_pain` | `smallint` | **`NOT NULL` (BUG!)**, `BETWEEN 0 AND 10` | **Drop `NOT NULL`** so skipped stays `NULL` and `0` means explicit zero pain | `daily_logs.pelvic_pain` (`smallint null`) | `pelvic_pain` | **Fixed in V2** |
| `bleeding` | `health.ts` | `Bleeding \| null` | `'None'`, `'Spotting'`, `'Light'`, `'Medium'`, `'Heavy'`, `null` | Optional | `daily_logs.bleeding` | `text` | `in ('none','spotting','light','moderate','heavy')` | **Explicit mapping:** `'Medium'` ↔ `'moderate'`, lowercase others; reject unknown strings | `daily_logs.bleeding` (`text null`) | `bleeding` (canonical lowercase; API accepts UI casing/Medium alias) | **Mapped in API** |
| `fatigue` | `health.ts` | `Fatigue \| null` | `'None'`, `'Mild'`, `'Moderate'`, `'Severe'`, `null` | Optional | `daily_logs.fatigue` | `smallint` | `BETWEEN 0 AND 10` | **Do NOT silently convert historic 0–10 integers to categories!** Preserve `fatigue` (`smallint null`) and add `fatigue_level` (`text null`). | `daily_logs.fatigue_level` (`text null`) + legacy `daily_logs.fatigue` (`smallint null`) | `fatigue_level` (`'none'\|'mild'\|'moderate'\|'severe'`), legacy `fatigue_score` | **Resolved non-destructively** |
| `symptoms` | `health.ts` | `string[]` | `'Cramps'`, `'Back pain'`, `'Bloating'`, `'Painful bowel movements'`, `'Painful urination'`, `'Nausea'` | Optional | None | — | — | Canonical slugs (`cramps`, `back_pain`, `bloating`, `painful_bowel_movements`, `painful_urination`, `nausea`); distinguish `NULL` (unanswered) vs `{}` (explicitly none) | `daily_logs.symptoms` (`text[] null`) | `symptoms` | New |
| `impact` | `health.ts` / `CheckInDialog.tsx` | `string \| null` | `'None'`, `'A little'`, `'Some'`, `'A lot'`, `null` | Optional | None | — | — | Map to `'none'`, `'a_little'`, `'some'`, `'a_lot'` | `daily_logs.daily_impact` (`text null`) | `daily_impact` | New |
| `medication` | `health.ts` | `Medication \| null` | `'Yes'`, `'No'`, `'Prefer not to answer'`, `null` | Optional | None | — | — | Map to `'yes'`, `'no'`, `'prefer_not_to_answer'` | `daily_logs.medication_taken` (`text null`) | `medication_taken` | New |
| *(DB-only)* | `20261215000100` | — | `true \| false \| null` | Optional | `daily_logs.period_started` | `boolean` | Nullable | Preserve as-is | `daily_logs.period_started` (`boolean null`) | `period_started` | Existing |

## 4. Compatibility Matrix — Consent, Cycles, Wearables, Screening

| Domain | Source | Existing table | Status in V2 |
| --- | --- | --- | --- |
| Consent decisions | `docs/privacy_design.md`, `docs/database_schema.md` | None | **New append-only table `consent_records`** (`terms_privacy`, `research`, `doctor_report_sharing`). Research opt-in is optional and never auto-granted. |
| Menstrual cycles | `docs/database_schema.md`, `docs/api_contract.md` | None | **New table `menstrual_cycles`** (`start_date`, optional `end_date >= start_date`, `flow`, `source`, `notes`). Distinct from baseline questionnaire history. |
| Onboarding drafts | `docs/patient_workflow.md`, `docs/api_contract.md` | None | **New table `onboarding_drafts`** (1 per user, owner-only RLS, replaced `sessionStorage`). |
| Onboarding idempotency | Phase 11 requirement | None | **New table `onboarding_submissions`** (tracks idempotency keys & request hashes per user). |
| Questionnaires | `20261215000100` | `questionnaires` | **Extended non-destructively** with `kind`, `schema_version`, `period_start`, `period_end`, `submitted_at`, `skipped_question_ids`, `idempotency_key`. Direct `DELETE` revoked from `authenticated` to preserve history. |
| Wearables | `20261215000100` | `wearable_daily` | **Preserved & extended** with `source_record_id`, `imported_at`. Service-role writes only. |
| Screening results | `20261215000100` | `screening_results` | **Preserved & extended** (`score` made nullable for unvalidated descriptive outputs; added `assessment_type`, `status`, `result_summary`, `is_research_demo`, `dataset_version`, `feature_schema_version`). Service-role writes only. |

## 5. Missing-Value & Semantic Rules

Every layer (PostgreSQL, FastAPI, documentation) strictly distinguishes:

| State | Representation | Meaning |
| --- | --- | --- |
| `NULL` / omitted | SQL `NULL`, JSON `null` | Patient did not answer / unknown / not yet recorded |
| Explicit zero | `0` (`pelvic_pain = 0`) | Patient explicitly reported zero pain (NOT unknown) |
| Explicit negative | `false` / `'no'` / `'none'` | Patient explicitly answered No or None |
| Prefer not to answer | `'prefer_not_to_say'` / `'prefer_not_to_answer'` | Patient consciously declined to disclose |
| Not applicable | Omitted + optional `skipped_question_ids` entry | Question skipped or conditionally inapplicable |
| Empty array | `'{}'` in `symptoms` | Patient explicitly indicated no associated symptoms today |
| Missing field in PATCH/PUT draft | Key absent from payload | Do not overwrite previously saved value (for partial draft saves) |

**Forbidden substitutions (enforced in backend validation & tests):**
- Never convert unknown pain → `0`
- Never convert unanswered boolean → `false`
- Never convert unknown cycle length → `28`
- Never convert unreported bleeding → `'moderate'`
- Never convert age integer → fabricated `date_of_birth`
- Never silently map historical numeric `fatigue` (`0–10`) → categorical `fatigue_level`

## 6. Questionnaire Kind Reconciliation

| Document | Previously written value | Canonical V2 value |
| --- | --- | --- |
| `docs/database_schema.md` | `onboarding_basic` | **`basic_onboarding`** (aligned with `api_contract.md` and `questionnaire_data_contract.md`) |
| `docs/api_contract.md` | `basic_onboarding`, `daily_checkin`, `historical_assessment` | **`basic_onboarding`, `daily_checkin`, `historical_assessment`** |
| `docs/questionnaire_data_contract.md` | `basic_onboarding`, `daily_checkin`, `historical_assessment` | **`basic_onboarding`, `daily_checkin`, `historical_assessment`** |

## 7. Security Drift Caught in Baseline Migration (`20261215000100_endosense.sql`)

1. **`questionnaires` allowed `DELETE` by `authenticated`**: conflicts with preserving immutable historical submissions. V2 revokes `DELETE` on `questionnaires` from `authenticated` (account deletion still cascades via `auth.users` FK / trusted admin path).
2. **`daily_logs.pelvic_pain` was `NOT NULL`**: prevented skipping pain questions. Fixed by dropping `NOT NULL`.
3. **No `updated_at` timestamps**: V2 adds `updated_at` + trigger `public.set_updated_at()` on mutable tables (`profiles`, `daily_logs`, `onboarding_drafts`, `menstrual_cycles`).
4. **No `consent_records` / `onboarding_drafts` / `menstrual_cycles` / `onboarding_submissions`**: Added in V2 migration with least-privilege column grants and strict owner-only RLS.
5. **Root `.env.example` vs Supabase Auth**: Root `.env.example` still lists `DATABASE_URL` and `SECRET_KEY` / `ACCESS_TOKEN_EXPIRE_MINUTES` from an old local-JWT proposal. `backend/.env.example` documents the approved Supabase Auth configuration without removing the root file (for minimal blast radius).
6. **Frontend Vite port**: Default Vite dev server is `http://localhost:5173`; prompt also specifies `http://127.0.0.1:5174`. FastAPI CORS allowlist includes both (`http://127.0.0.1:5174`, `http://localhost:5174`, `http://127.0.0.1:5173`, `http://localhost:5173`) without wildcard `*` origins.
