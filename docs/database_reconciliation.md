# Database Inspection & Migration Reconciliation

**Project:** EndoSense AI (`hysjexmyiylncjcxyhoh`, `eu-west-1`, PostgreSQL `17.12.0.002`)  
**Inspected:** 2026-12-29 (read-only metadata queries via `supabase_mcp`)  
**Hosted changes made during this review:** **None** (new migrations are review-ready in `supabase/migrations/` only).

---

## 1. Hosted Aggregate State (No Patient Payloads Read)

| Object | Count |
| --- | --- |
| `auth.users` | 10 |
| `public.profiles` | 6 |
| `public.questionnaires` | 6 |
| `public.onboarding_submissions` | 6 |
| `public.consent_records` | 14 |
| `public.menstrual_cycles` | 6 |
| `public.daily_logs` | 4 |
| `public.onboarding_drafts` | 0 |
| `public.wearable_daily` | 0 |
| `public.screening_results` | 0 |
| Users with `>1` `basic_onboarding` questionnaire | **0** |

**Migration history (`supabase_migrations.schema_migrations`):**
- Only **`20261222073012` (`endosense_v2`)** is recorded.
- Neither the baseline (`20261215000100`) nor Task 7 safeguards/calendar SQL appear in CLI migration history.

---

## 2. Classification Matrix (Hosted DB vs. Version-Controlled Git)

| Database Object / Change | Classification | Notes |
| --- | --- | --- |
| Baseline 5 tables (`profiles`, `questionnaires`, `daily_logs`, `wearable_daily`, `screening_results`) | **2. Already applied, missing from CLI history** | Applied manually in SQL Editor prior to `20261222073012`. Live policies use `insert_own`/`update_own` on `profiles`, `daily_logs`, `questionnaires` (behaviorally identical to repo `add_own`/`edit_own`). Do **not** re-run `20261215000100_endosense.sql`. |
| V2 additive schema (`20261221000100_endosense_v2.sql` vs hosted `20261222073012_endosense_v2`) | **4. Applied with different migration timestamp** | Function/table/column definitions match repo V2; timestamp drift occurred because `apply_migration` recorded execution UTC timestamp `20261222073012` while the repo file is `20261221000100`. Do **not** reapply V2. |
| `screening_results.patient_descriptive_only` (`RESTRICTIVE` SELECT policy) | **2. Already applied manually, now versioned** | Confirmed live `permissive = 'RESTRICTIVE'` ANDed with `read_own`. Converted into `20261229000100_task7_patient_safeguards_and_calendar.sql`. |
| `public.current_research_participants` view (`security_invoker = true`, `service_role` only) | **2. Already applied manually, now versioned** | Included idempotently in `20261229000100`. |
| `public.check_basic_answers_v1()` + triggers `check_basic_draft`, `check_basic_submission` | **2. Already applied manually, now versioned** | Included idempotently in `20261229000100`. |
| `complete_onboarding` timezone-scoped wrapper + `complete_onboarding_v2_internal` | **2. Already applied manually, now versioned** | Confirmed `proconfig = ["search_path=\"\"", "TimeZone=UTC"]`, `anon` revoked. Included idempotently in `20261229000100`. |
| Partial unique index `questionnaires_single_basic_onboarding_uidx` & `onboarding_submissions_single_user_uidx` | **5. New change required** | Added in `20261229000200_single_onboarding_and_symptom_confirmation.sql`. Precondition check verifies 0 duplicates first (currently `0` on hosted). |
| Per-user advisory lock in `complete_onboarding_v2_internal` (blocks different keys for same user) | **5. New change required** | Added in `20261229000200`. |
| `prevent_completed_draft` trigger on `onboarding_drafts` | **5. New change required** | Added in `20261229000200` (raises `23505` if a stale draft writes after completion). |
| Covering index `onboarding_submissions_questionnaire_id_idx` | **5. New change required** | Added in `20261229000200` (clears Supabase `unindexed_foreign_keys` INFO lint). |
| `public.daily_logs.symptoms_confirmed boolean null` + check constraint + column grants | **5. New change required** | Added in `20261229000200` with zero backfill so legacy empty arrays stay ambiguous (`NULL`). |

---

## 3. Reconciliation Procedure & Deployment Order (Pending Review)

### For Fresh Environments (Local / CI / New Staging)
Run in strict timestamp order:
1. `20261215000100_endosense.sql`
2. `20261221000100_endosense_v2.sql`
3. `20261229000100_task7_patient_safeguards_and_calendar.sql`
4. `20261229000200_single_onboarding_and_symptom_confirmation.sql`

### For Hosted Development (`hysjexmyiylncjcxyhoh`) — **DO NOT execute automatically**
1. Verify backup / PITR snapshot is available.
2. **Do not** re-run `20261215000100` or `20261221000100` (or `20261229000100` unless you intentionally mark it reconciled after team review — `20261229000100` is idempotent and will safely no-op on already-present objects).
3. After PR #9 approval, apply **`20261229000200_single_onboarding_and_symptom_confirmation.sql`** via approved review workflow.
4. Keep `20261222073012_endosense_v2` untouched in `schema_migrations`; record reconciliation decision before any automated `supabase db push`.

---

## 4. Risks & Rollback Considerations
- Both new migrations run inside `BEGIN; ... COMMIT;` with `lock_timeout = '5s'`. Any failure rolls back atomically.
- Adding `symptoms_confirmed` is nullable with zero backfill — existing rows remain untouched and display neutrally until edited.
- To roll back `20261229000200` before real patient use: drop `prevent_completed_draft` trigger, drop the 3 new indexes, drop `daily_logs.symptoms_confirmed`, and restore the prior `complete_onboarding_v2_internal` definition from `20261221000100_endosense_v2.sql`. Never run destructive drops against populated production tables.
