# Database V2 Migration Review & Deployment Guide

**Migration file:** [`supabase/migrations/20261221000100_endosense_v2.sql`](../supabase/migrations/20261221000100_endosense_v2.sql)  
**Status:** Ready for team review — **NOT applied to the shared Supabase project.**

## 1. Pre-Deployment Checklist (Required Before Approval)

- [ ] Run [`supabase/inspection/schema_audit.sql`](../supabase/inspection/schema_audit.sql) in the shared Supabase Dashboard SQL Editor (read-only) and save metadata comparison.
- [ ] Confirm all 5 baseline tables exist (`profiles`, `questionnaires`, `daily_logs`, `wearable_daily`, `screening_results`) and match `20261215000100_endosense.sql`.
- [ ] Confirm whether `20261215000100_endosense.sql` was run manually in SQL Editor (no `supabase_migrations.schema_migrations` row). **Never re-run `20261215000100_endosense.sql`.**
- [ ] Take a backup or verify point-in-time recovery (PITR) is available.
- [ ] Review all new tables, check constraints, column grants, and the `public.complete_onboarding(...)` `SECURITY DEFINER` RPC.
- [ ] Obtain team approval before executing on the shared development project.

## 2. Reconciling Manual Baseline Migration History

If `20261215000100_endosense.sql` was originally pasted manually into the Supabase SQL Editor:
- Do **not** blindly run `supabase db push` from scratch (it would fail attempting to recreate `public.profiles`).
- Either apply `20261221000100_endosense_v2.sql` as a single reviewed SQL Editor run, **or** after confirming live parity mark the baseline version as applied with the team's approved CLI workflow (`supabase migration repair --status applied 20261215000100`).

## 3. What Changes (Purely Additive)

| Action | Target | Summary |
| --- | --- | --- |
| Function | `public.set_updated_at()` | `SECURITY INVOKER` trigger function with pinned `search_path = ''`. |
| Extend | `public.profiles` | Adds `updated_at`, `date_of_birth`, `age_years`, `height_cm`, `weight_kg`, `timezone`, `onboarding_status`, `onboarding_step`, `onboarding_version`, `onboarding_completed_at`, `goal_preference`. Locks protected fields from client updates. |
| Extend | `public.questionnaires` | Adds `kind`, `schema_version`, `period_start`, `period_end`, `submitted_at`, `skipped_question_ids`, `idempotency_key`. Revokes `DELETE` from `authenticated` to preserve immutable history. |
| Extend | `public.daily_logs` | Drops `NOT NULL` on `pelvic_pain`; adds `fatigue_level`, `symptoms`, `daily_impact`, `medication_taken`, `updated_at`. Preserves legacy numeric `fatigue` intact. |
| Extend | `public.wearable_daily` | Adds `source_record_id`, `imported_at`. Service-role writes remain enforced. |
| Extend | `public.screening_results` | Drops `NOT NULL` on `score`; adds `assessment_type`, `status`, `result_summary`, `is_research_demo`, `dataset_version`, `feature_schema_version`. |
| Create | `public.onboarding_drafts` | Owner-only server-side onboarding checkpoint (replaces browser `sessionStorage`). |
| Create | `public.consent_records` | Strictly append-only consent & withdrawal ledger (`terms_privacy`, `research`, `doctor_report_sharing`). |
| Create | `public.menstrual_cycles` | Historical reported cycle events with `end_date >= start_date` and `UNIQUE(user_id, start_date)`. |
| Create | `public.onboarding_submissions` | Idempotency ledger preventing duplicate onboarding commits. |
| Function | `public.complete_onboarding(...)` | Atomic `SECURITY DEFINER` RPC with pinned `search_path = ''`, `auth.uid()` check, advisory xact lock, and idempotent replay/conflict handling. |

## 4. Rollback Considerations

Because the migration runs inside `begin; ... commit;`, **any error during execution automatically rolls back all changes with zero partial state.**

If a rollback is ever needed *after* commit in development:
1. Prefer writing a forward corrective migration rather than dropping tables containing data.
2. Only if zero real data exists in new tables, dropping newly added functions/tables and restoring column constraints must be reviewed carefully (never run destructive SQL on shared data without a backup).
3. Specifically note: re-adding `NOT NULL` on `daily_logs.pelvic_pain` or `screening_results.score` will fail if any `NULL` rows were recorded post-V2 — which is expected data-preservation behavior.
