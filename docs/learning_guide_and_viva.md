# EndoSense AI — Learning Guide, Viva Q&A (25), and Manan Update

---

## Part 1 — Simple Architecture Guide

### How the whole app talks
1. **React + TypeScript (Browser)** renders the Botanical Liquid Glass UI.
2. **Supabase Auth** is the **single identity system** (sign-up, email verification, sign-in, password reset, JWT issuance). No second password database exists in FastAPI.
3. **FastAPI (Python)** receives `Authorization: Bearer <access_token>`, cryptographically verifies the JWT (`ES256`/`RS256` via cached JWKS, optional `HS256`, or `/auth/v1/user`), extracts `user_id`, validates request payloads via Pydantic (`extra="forbid"`), and calls Supabase PostgREST/RPC **forwarding the caller's own Bearer JWT**.
4. **PostgreSQL + RLS (Row Level Security)** acts as the final security barrier: even if FastAPI had a bug, `user_id = (select auth.uid())` prevents any user from reading, modifying, or deleting another user's rows.

### Core engineering ideas used in EndoSense AI
- **Database Normalization:** Instead of stuffing everything in one giant JSON blob, patient profile, active onboarding drafts, immutable questionnaire submissions, append-only consents, reported menstrual cycles, daily logs, wearables, and screening results each have clear tables with primary keys (`uuid`), foreign keys (`auth.users(id) on delete cascade`), unique constraints, and check constraints.
- **Atomic Transactions (`complete_onboarding`):** Final onboarding writes to 5 tables (`profiles`, `questionnaires`, `consent_records`, optional `menstrual_cycles`, `onboarding_submissions`) and deletes `onboarding_drafts` inside **one PostgreSQL function/transaction**. If step 4 fails, steps 1–3 automatically roll back.
- **Idempotency:** Retrying a timed-out request with the same `idempotency_key` + matching SHA-256 `request_hash` returns the original result with `replayed: true` instead of duplicating records. Reusing the key with a **different** payload fails with `409` (`23505`).
- **Missing-value Semantics:** `NULL` = skipped/unknown, `0` = explicit zero pain, `false` = explicit No, `'prefer_not_to_say'` = declined, `{}` = explicitly no symptoms. Never substitute `28` days or `'moderate'` flow!
- **Questionnaire Versioning:** Storing `kind`, `version`, and `schema_version` prevents mixing old and new question meanings when computing trends or building research features.
- **Consent Separation:** `terms_privacy`, `research`, and `doctor_report_sharing` are separate append-only rows. Declining research never blocks ordinary tracking.

---

## Part 2 — 25 Interview & Viva Questions with Answers

1. **Why use Supabase Auth instead of storing hashed passwords in FastAPI?**  
   One identity system eliminates duplicated auth logic, password-reset bugs, and mismatched `auth.users` / `auth.uid()` IDs required by PostgreSQL RLS.
2. **How does FastAPI verify a Supabase access token?**  
   It extracts the Bearer token, validates signature (`ES256`/`RS256`/`EdDSA` via cached JWKS with rotation, legacy `HS256`, or live `/auth/v1/user`), issuer, audience (`authenticated`), expiry, and subject UUID.
3. **Why should FastAPI never trust a `user_id` sent in the request body?**  
   An attacker could swap `user_id` to read or overwrite another patient's health records (IDOR/BOLA). Identity always comes from the verified JWT, and Pydantic `extra="forbid"` rejects client-supplied `user_id` with `422`.
4. **Why forward the user's Bearer JWT to PostgREST instead of using the `service_role` key?**  
   `service_role` carries `BYPASSRLS`. Forwarding the user's JWT ensures PostgreSQL RLS enforces ownership on every single query.
5. **What is Row Level Security (RLS) and why is `(select auth.uid())` preferred over `auth.uid()`?**  
   RLS filters/restricts rows at the database level per user. Wrapping `auth.uid()` in `(select ...)` lets Postgres evaluate it once per statement (initPlan) instead of once per row.
6. **Why do UPDATE policies need both `USING` and `WITH CHECK`?**  
   `USING` controls which existing rows can be updated; `WITH CHECK` prevents a user from changing a row's `user_id` to reassign ownership to someone else.
7. **Why use `TO authenticated` instead of `auth.role() = 'authenticated'`?**  
   `auth.role()` is deprecated in Supabase and can pass for anonymous sign-ins; `TO authenticated` cleanly targets the Postgres role alongside an ownership predicate.
8. **Why is `complete_onboarding` marked `SECURITY DEFINER`?**  
   Clients must not have direct `UPDATE` rights on `profiles.onboarding_status`, `onboarding_completed_at`, or `INSERT` rights on `onboarding_submissions`. The RPC runs elevated strictly after verifying `auth.uid() IS NOT NULL`, pinning `search_path = ''`, and revoking `EXECUTE` from `public` and `anon`.
9. **What does `SET search_path = ''` protect against?**  
   Schema-injection / object-shadowing attacks inside `SECURITY DEFINER` functions. Every object reference is explicitly schema-qualified (`public.*`, `pg_catalog.*`, `auth.uid()`).
10. **How did you make onboarding submission atomic?**  
    All writes (profile, questionnaire, consents, optional cycle, draft deletion, idempotency ledger) execute inside a single PL/pgSQL transaction. Any error rolls back the entire call.
11. **How does idempotency work in `POST /api/v1/patient/onboarding/complete`?**  
    FastAPI hashes the canonical request body (SHA-256). PostgreSQL acquires `pg_advisory_xact_lock` on `(user_id, idempotency_key)`, replays the stored payload (`replayed: true`) if hashes match, and raises `23505` (`409 Conflict`) if hashes differ.
12. **Why is `pg_advisory_xact_lock` useful in addition to a `UNIQUE` constraint?**  
    It serializes simultaneous concurrent retries for the same `(user_id, idempotency_key)` before inserting into `questionnaires` or `consent_records`, preventing race-condition errors.
13. **Why is `daily_logs.pelvic_pain` nullable in V2 instead of `NOT NULL`?**  
    In the baseline migration, `NOT NULL` forced skipped pain to either fail or be faked as `0`. Making it nullable distinguishes skipped (`NULL`) from explicitly reported zero pain (`0`).
14. **How did you resolve the `fatigue` mismatch without losing data?**  
    Legacy `fatigue smallint` (`0..10`) was preserved intact with no silent conversion, while canonical `fatigue_level text` (`'none'|'mild'|'moderate'|'severe'`) was added for the frontend scale.
15. **How is `'Medium'` bleeding handled between frontend and database?**  
    The database stores canonical lowercase `'moderate'`. Pydantic input normalization explicitly maps UI `'Medium'` → `'moderate'` and rejects unknown values with `422`.
16. **Why are `questionnaires` immutable and `consent_records` append-only?**  
    To preserve clinical/audit history and prove exactly when a patient answered a specific schema version or withdrew consent. `authenticated` has no `DELETE` on `questionnaires` and no `UPDATE`/`DELETE` on `consent_records`.
17. **What prevents a user from logging two daily check-ins for the same day?**  
    `UNIQUE (user_id, log_date)` on `daily_logs`, paired with `PUT /api/v1/patient/daily-logs/{YYYY-MM-DD}` upserts using the patient's local calendar date (never UTC `.toISOString()`).
18. **Why store `onboarding_drafts` in PostgreSQL instead of `sessionStorage`/`localStorage`?**  
    Browser storage persists sensitive health answers on shared devices, fails cross-device resumption, and isn't protected by database auth/RLS.
19. **How do you distinguish `"no symptoms"` from `"didn't answer symptoms"`?**  
    `symptoms = NULL` means unanswered/unknown; `symptoms = '{}'::text[]` (empty array) means explicitly no associated symptoms.
20. **Why were `cycleLengthDays: '28'` and `flowLevel: 'Moderate'` defaults flagged as bugs?**  
    They fabricate clinical assumptions when a patient skips those inputs, corrupting both descriptive trends and future ML features.
21. **Why is `has_diagnosed_condition` a target-leakage risk for Manan's ML model?**  
    Using an existing diagnosis as an input feature to predict diagnosis gives artificially inflated accuracy and is unusable for undiagnosed screening.
22. **Why keep `terms_privacy`, `research`, and `doctor_report_sharing` consents separate?**  
    Ethical/privacy design requires optional research participation and clinician sharing to be independent of ordinary app use, each independently revocable.
23. **How are secrets and CORS handled safely?**  
    `backend/.env` is gitignored and holds only the Supabase URL + publishable key (never `service_role`). CORS uses an explicit localhost allowlist (never `*` with credentials), and API responses set `Cache-Control: private, no-store`.
24. **Why keep database/backend work and frontend integration on separate branches?**  
    Clean separation reduces merge conflicts, keeps PR reviews focused, lets backend/DB land independently, and preserves a clear rollback boundary.
25. **Why did live DB inspection matter before running migrations?**  
    It revealed `supabase_migrations` was empty (baseline SQL had been run manually), policy names differed (`insert_own`/`update_own` vs `add_own`/`edit_own`), and `service_role` lacked CRUD grants on 3 tables — preventing blind re-runs that would have crashed.

---

## Part 3 — Concise Update Message for Manan (Ready to Copy)

> Hi Manan — quick EndoSense AI update:
>
> - **Live Supabase (`hysjexmyiylncjcxyhoh`, eu-west-1, PG 17.12):** Inspected read-only first (confirmed baseline was run manually with 0 rows and empty CLI history), then applied the additive V2 migration (`20261222073012_endosense_v2`) and ran live transactional RLS/upsert/idempotency tests (`ALL_LIVE_SUPABASE_RLS_AND_UPSERT_CHECKS_PASSED`, rolled back to 0 rows).
> - **FastAPI backend (`feature/endosense-database`):** All patient endpoints implemented, configured locally with publishable key only, pytest 13/13 passing, running on `http://127.0.0.1:8000/docs`.
> - **PR #6 review (`docs/pr6_review.md`):** Found a few items to align before we wire the frontend (`feature/patient-onboarding-integration`): scalar `goal_preference` vs array `goal_preferences`, exact family-history JSON key, minimum required onboarding fields, height/weight snapshot needs, and removing `'28'`/`'Moderate'` defaults.
> - **ML handover (`docs/ml_handover_manan.md`):** Documented all available V2 features, units, missingness semantics, consent gate (`purpose='research'`), and target-leakage warnings (`has_diagnosed_condition`, `diagnosed_conditions_detail`). Whenever you're ready, please review PR #6 and confirm the verified dataset mapping, `historical_assessment` questions, and leakage exclusions so I can start Stage B frontend integration.
