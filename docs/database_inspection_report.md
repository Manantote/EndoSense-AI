# Database Inspection Report — EndoSense AI

**Inspection date:** 2026-12-22 (live inspection via `supabase_mcp`)  
**Live shared Supabase status:** **COMPLETED (read-only)** — connected to **EndoSense AI** (`hysjexmyiylncjcxyhoh`, region `eu-west-1`, PostgreSQL `17.12.0.002`, `ACTIVE_HEALTHY`).  
**Local baseline schema status:** Matched directly against `supabase/migrations/20261215000100_endosense.sql`. **V2 migration has NOT been applied yet.**

## 1. Live Project & Connection Summary

| Property | Live Finding |
| --- | --- |
| Project Name / Ref | `EndoSense AI` / `hysjexmyiylncjcxyhoh` |
| API URL | `https://hysjexmyiylncjcxyhoh.supabase.co` |
| Region / Status | `eu-west-1` / `ACTIVE_HEALTHY` |
| PostgreSQL Engine | `17.12.0.002` (engine `17`, GA) |
| Migration History (`supabase_migrations`) | **Empty (`[]`)** — `20261215000100_endosense.sql` was run manually in SQL Editor. **Do NOT re-run it.** |
| Public Tables / Row Counts | 5 baseline tables, RLS enabled on all 5, **`0` rows** in each (`auth.users` count: `3`) |
| Functions / Triggers in `public` | None yet |
| Security Advisor | **WARN:** `auth_leaked_password_protection` disabled ([remediation](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)) |
| Performance Advisor | `INFO`: `questionnaires_history` and `screening_results_history` unused (expected with 0 rows) |

### Live vs. Baseline Migration Differences Caught

1. **RLS policy names:** Live DB uses `insert_own` / `update_own` on `profiles`, `questionnaires`, and `daily_logs`, whereas `20261215000100_endosense.sql` uses `add_own` / `edit_own`. V2's `drop policy if exists delete_own on public.questionnaires;` matches the live policy name cleanly.
2. **`service_role` table grants:** Currently `service_role` has only `REFERENCES, TRIGGER, TRUNCATE` on `profiles`, `questionnaires`, and `daily_logs` (full CRUD is granted on `wearable_daily` and `screening_results`). V2 explicitly grants `select, insert, update, delete` to `service_role` on all mutable tables.
3. **`anon` grants:** Zero grants on all 5 `public` tables.
4. **Column/constraint parity:** All columns, types, defaults, PKs, FKs (`ON DELETE CASCADE`), unique keys, and check constraints match `20261215000100_endosense.sql`. The exact baseline issues targeted by V2 remain live (`daily_logs.pelvic_pain` `NOT NULL`, `screening_results.score` `NOT NULL`, `questionnaires` `DELETE` granted to `authenticated`, missing V2 tables/RPC).

## 2. How to Run the Live Read-Only Inspection

When you have access to the shared **EndoSense AI** Supabase project:

1. Open **Supabase Dashboard → SQL Editor → New query**.
2. Paste the entire contents of [`supabase/inspection/schema_audit.sql`](../supabase/inspection/schema_audit.sql).
3. Click **Run** (100% read-only; reads metadata only, zero patient data or auth secrets).
4. Compare the live output against Section 3 below before approving/applying the V2 migration.
5. Check query #17 specifically: if `20261215000100_endosense.sql` was pasted manually in the SQL Editor, `supabase_migrations.schema_migrations` will not list it — **do not re-run `20261215000100_endosense.sql`**, and apply only the additive V2 migration after review.

> **Important:** Do NOT run `supabase db reset`, do NOT modify `20261215000100_endosense.sql`, and do NOT run the V2 migration against the shared project without separate team approval.

## 3. Baseline Repository Migration Inventory (`20261215000100_endosense.sql`)

| Table | Columns | Primary Key / Unique | Check Constraints | RLS Enabled | Grants (`authenticated`) | Grants (`service_role`) |
| --- | --- | --- | --- | --- | --- | --- |
| `public.profiles` | `user_id uuid`, `created_at timestamptz`, `display_name text` | PK `user_id` → `auth.users(id) ON DELETE CASCADE` | `length(display_name) between 1 and 80` | Yes | `SELECT`, `INSERT(display_name)`, `UPDATE(display_name)`, `DELETE` | Default |
| `public.questionnaires` | `id uuid`, `user_id uuid`, `created_at timestamptz`, `version text`, `answers jsonb` | PK `id`, FK `user_id` → `auth.users(id)` | `length(version) 1..50`, `answers` non-empty JSON object | Yes | `SELECT`, `INSERT(version, answers)`, **`DELETE` (should be revoked in V2)** | Default |
| `public.daily_logs` | `id uuid`, `user_id uuid`, `created_at timestamptz`, `log_date date`, `pelvic_pain smallint`, `bleeding text`, `fatigue smallint`, `period_started boolean` | PK `id`, FK `user_id`, `UNIQUE(user_id, log_date)` | `pelvic_pain 0..10` (**NOT NULL — bug**), `bleeding` 5-value enum, `fatigue 0..10` | Yes | `SELECT`, `INSERT(5 cols)`, `UPDATE(5 cols)`, `DELETE` | Default |
| `public.wearable_daily` | `id uuid`, `user_id uuid`, `created_at timestamptz`, `log_date date`, `provider text`, `steps int`, `sleep_minutes int`, `resting_hr_bpm int` | PK `id`, FK `user_id`, `UNIQUE(user_id, log_date, provider)` | `steps >= 0`, `sleep 0..1440`, `hr > 0`, `num_nonnulls(...) > 0` | Yes | `SELECT` only | `SELECT, INSERT, UPDATE, DELETE` |
| `public.screening_results` | `id uuid`, `user_id uuid`, `created_at timestamptz`, `model_version text`, `window_start date`, `window_end date`, `score numeric`, `explanation jsonb` | PK `id`, FK `user_id` | `window_end >= window_start`, `score 0..1` (**NOT NULL**), `explanation` object | Yes | `SELECT` only | `SELECT, INSERT, UPDATE, DELETE` |

## 4. Schema Drift vs. Approved Architecture & Frontend Types

| Area | Finding | Severity | Corrective Action in V2 Migration |
| --- | --- | --- | --- |
| `profiles` onboarding state | Missing `onboarding_status`, `onboarding_step`, `onboarding_completed_at`, `onboarding_version`, `goal_preference`, `timezone`, `date_of_birth`, `age_years`, `height_cm`, `weight_kg`, `updated_at` | High | Add nullable/defaulted columns with `CHECK` constraints and `updated_at` trigger. |
| `daily_logs.pelvic_pain` | `NOT NULL` prevents skipping pain questions | High | `ALTER COLUMN pelvic_pain DROP NOT NULL`. `0` = explicit no pain; `NULL` = skipped. |
| `daily_logs.fatigue` | Integer `0–10` vs. frontend categorical `'None' \| 'Mild' \| 'Moderate' \| 'Severe'` | High | Preserve `fatigue smallint null`; add canonical `fatigue_level text null`. No silent conversion. |
| `daily_logs` missing fields | Missing `symptoms text[]`, `daily_impact text`, `medication_taken text`, `updated_at timestamptz` | High | Add columns with `CHECK` constraints & least-privilege grants. |
| `questionnaires` history | Missing `kind`, `schema_version`, `period_start`, `period_end`, `submitted_at`, `skipped_question_ids`, `idempotency_key`; `authenticated` has `DELETE` | High | Add columns with constraints & partial unique idempotency index; revoke `DELETE` from `authenticated`. |
| `onboarding_drafts` | Table missing (prototype uses `sessionStorage`) | High | Create owner-scoped table with strict RLS and `updated_at` trigger. |
| `consent_records` | Table missing (no privacy/research/sharing audit trail) | High | Create append-only table; no `UPDATE`/`DELETE` grants for `authenticated`. |
| `menstrual_cycles` | Table missing (no cycle event history) | High | Create table with `end_date >= start_date`, `UNIQUE(user_id, start_date)`, owner-only RLS. |
| `onboarding_submissions` | Table missing (no atomic idempotency ledger) | High | Create ledger + atomic `SECURITY DEFINER` RPC `public.complete_onboarding`. |
| `wearable_daily` | Missing `source_record_id`, `imported_at` | Medium | Add nullable `source_record_id` and `imported_at` default `now()`. |
| `screening_results` | `score` is `NOT NULL`; missing `assessment_type`, `status`, `result_summary`, `is_research_demo`, `dataset_version`, `feature_schema_version` | Medium | Drop `NOT NULL` on `score`; add descriptive metadata columns with safe defaults. |
| `auth` trigger / privileges | No `updated_at` trigger; baseline relies on `default auth.uid()` | Low | Add `public.set_updated_at()` trigger; keep explicit `auth.uid()` checks + column-level grants. |

## 5. Migration Prerequisites (Before Applying to Shared Supabase)

1. Run [`supabase/inspection/schema_audit.sql`](../supabase/inspection/schema_audit.sql) against the live shared project and confirm the 5 baseline tables match Section 3.
2. Confirm no existing `daily_logs.fatigue` rows are dropped or overwritten (V2 preserves them intact).
3. Confirm no duplicate `(user_id, log_date)` rows or out-of-range values exist (already enforced by baseline constraints).
4. Review whether `20261215000100_endosense.sql` was run manually in SQL Editor vs. Supabase CLI; never re-apply it.
5. Take a database backup / confirm point-in-time recovery before applying the V2 migration after team approval.
6. Confirm the exact Supabase project region, owner, and auth JWT signing configuration (`ES256`/`RS256` JWKS vs. `HS256` legacy).
