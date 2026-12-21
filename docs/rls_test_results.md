# RLS, Constraint, Atomicity & Idempotency Test Results — EndoSense AI

**Test date:** 2026-12-21  
**Database environment:** Isolated disposable **PostgreSQL 18.4** (`initdb` cluster in scratch directory, destroyed immediately after run; port `55432` on `127.0.0.1`).  
**Authentication model:** Simulated Supabase `auth` schema (`auth.users`, `auth.uid()` reading `request.jwt.claim.sub`) and real PostgreSQL roles (`anon`, `authenticated`, `service_role BYPASSRLS`).  
**Test script:** [`supabase/tests/rls_regression.sql`](../supabase/tests/rls_regression.sql)

> **Transparency note:** Because Docker Desktop and a linked live Supabase project were not available in this session, these database tests ran against real local PostgreSQL 18.4 with simulated Supabase Auth roles — **not** against live Supabase GoTrue/PostgREST JWT issuance. Live two-account Supabase API testing remains pending until connected to a disposable/dev Supabase project.

## Migration Lifecycle Checks

| # | Test Name | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| M1 | Apply baseline migration `20261215000100_endosense.sql` | Clean commit, 5 tables created | `COMMIT`, zero errors | PASS |
| M2 | Seed pre-V2 fictional legacy rows | 1 profile, 1 `v0` questionnaire, 1 daily log (`fatigue = 6`) inserted | 4 `INSERT 0 1` | PASS |
| M3 | Apply additive V2 migration `20261221000100_endosense_v2.sql` | Clean commit, existing rows preserved | `COMMIT`, `UPDATE 1` preserved `v0` as `schema_version` | PASS |
| M4 | Legacy data preservation check | `Legacy Fictional`, `onboarding_status='not_started'`, `fatigue=6`, `fatigue_level=NULL` | Exact match | PASS |
| M5 | Empty DB precondition check | Migration aborts cleanly when baseline tables are absent | Exit code `3`, clear exception listing 5 missing tables | PASS |
| M6 | Read-only `schema_audit.sql` check | Executes `SELECT` metadata queries cleanly | Returned database metadata, extensions, schemas, tables | PASS |

## SQL RLS & Security Regression Scenarios (`supabase/tests/rls_regression.sql`)

| # | Test Name | Expected Result | Actual Result | Status |
| --- | --- | --- | --- | --- |
| 1 | Anonymous access blocked on all 9 tables | SQLSTATE `42501` | All 9 rejected with `42501` | PASS |
| 2 | Anonymous execution of `complete_onboarding` RPC | SQLSTATE `42501` | Rejected with `42501` | PASS |
| 3 | Patient A saves & reads own `onboarding_drafts` | 1 row returned | 1 row returned | PASS |
| 4 | Client directly mutates protected `profiles.onboarding_status` | SQLSTATE `42501` | Rejected with `42501` | PASS |
| 5 | Forged `user_id` ownership on `daily_logs` | SQLSTATE `42501` | Rejected with `42501` | PASS |
| 6 | Legacy numeric `fatigue=7` preserved after V2 | `fatigue=7`, `fatigue_level=NULL` | Exact match (no silent conversion) | PASS |
| 7 | Invalid `pelvic_pain` (`11`, `-1`) | SQLSTATE `23514` | Both rejected with `23514` | PASS |
| 8 | Invalid `bleeding` (`'Medium'` unmapped) | SQLSTATE `23514` | Rejected with `23514` | PASS |
| 9 | Invalid `fatigue_level` (`'extreme'`) | SQLSTATE `23514` | Rejected with `23514` | PASS |
| 10 | `NULL` `pelvic_pain` accepted (skipped) & `0` accepted distinctly | `NULL` stays `NULL`; `0` stays `0` | Exact match | PASS |
| 11 | Duplicate `daily_logs` `(user_id, log_date)` insert | SQLSTATE `23505` | Rejected with `23505` | PASS |
| 12 | `daily_logs` upsert (`ON CONFLICT DO UPDATE`) | Updates existing row cleanly | Updated `0 → 2` | PASS |
| 13 | Invalid menstrual cycle (`end_date < start_date`) | SQLSTATE `23514` | Rejected with `23514` | PASS |
| 14 | Partial failure in `complete_onboarding` (`invalid_goal`) | Rollback; 0 submissions, 0 consents | Rejected `22023`; 0 rows committed | PASS |
| 15 | Atomic `complete_onboarding` success | `status='completed'`, `replayed=false`, draft deleted | Exact match; draft count = 0 | PASS |
| 16 | Idempotent retry (same key + same hash) | `replayed=true`, same `questionnaire_id`, no duplicates | 1 questionnaire, 2 consent rows | PASS |
| 17 | Conflicting idempotency key (same key + different hash) | SQLSTATE `23505` | Rejected with `23505` | PASS |
| 18 | Questionnaire immutability (`DELETE` / `UPDATE` as `authenticated`) | SQLSTATE `42501` | Both rejected with `42501` | PASS |
| 19 | Consent immutability (`DELETE` / `UPDATE` as `authenticated`) | SQLSTATE `42501` | Both rejected with `42501` | PASS |
| 20 | Append-only consent withdrawal (`research` → `'withdrawn'`) | Appends 2nd row, preserves original | 2 rows for `research` | PASS |
| 21 | Client writes to `wearable_daily` / `screening_results` | SQLSTATE `42501` | Both rejected with `42501` | PASS |
| 22 | Cross-user isolation (Patient B reads all 9 tables) | 0 rows in every table | 0 rows across all 9 tables | PASS |
| 23 | Cross-user `UPDATE` / `DELETE` (`daily_logs`, `menstrual_cycles`) | 0 rows affected; Patient A data unchanged | 0 affected; Patient A still has 3 logs (`pain=2`) | PASS |
| 24 | Empty `auth.uid()` (expired/missing session) calls RPC | SQLSTATE `42501` | Rejected with `42501` | PASS |
| 25 | `service_role` inserts `screening_results` with `score=NULL` & `wearable_daily` | Owner reads 1 row; Patient B reads 0 | Exact match | PASS |

**Summary:** `NOTICE: ALL SQL RLS, CONSTRAINT, ATOMICITY, AND IDEMPOTENCY REGRESSION TESTS PASSED` (exit code `0`).

## Remaining Verification Pending

- Real Supabase Auth end-to-end test using two confirmed fictional `@example.com` accounts in a disposable/dev Supabase project (with real GoTrue JWTs and PostgREST HTTP requests).
- Live read-only schema audit on the shared **EndoSense AI** Supabase project via [`supabase/inspection/schema_audit.sql`](../supabase/inspection/schema_audit.sql).
