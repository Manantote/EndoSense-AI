# Database Schema — EndoSense AI (V2)

**Status:** V2 additive migration **applied and live-verified** on shared development Supabase project **EndoSense AI** (`hysjexmyiylncjcxyhoh`, `eu-west-1`, PostgreSQL `17.12`, migration version `20261222073012` / [`supabase/migrations/20261221000100_endosense_v2.sql`](../supabase/migrations/20261221000100_endosense_v2.sql)), built on top of baseline [`20261215000100_endosense.sql`](../supabase/migrations/20261215000100_endosense.sql).

All patient-owned tables reference `auth.users(id) on delete cascade`, enable Row Level Security (RLS), revoke broad privileges, grant explicit least-privilege column permissions, and enforce owner isolation via `(select auth.uid())`.

## Entity-Relationship Diagram

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "1:1"
  AUTH_USERS ||--o| ONBOARDING_DRAFTS : "0..1 active draft"
  AUTH_USERS ||--o{ ONBOARDING_SUBMISSIONS : "idempotency ledger"
  AUTH_USERS ||--o{ QUESTIONNAIRES : "immutable history"
  AUTH_USERS ||--o{ CONSENT_RECORDS : "append-only audit"
  AUTH_USERS ||--o{ MENSTRUAL_CYCLES : "reported cycles"
  AUTH_USERS ||--o{ DAILY_LOGS : "1 per local date"
  AUTH_USERS ||--o{ WEARABLE_DAILY : "1 per date/provider"
  AUTH_USERS ||--o{ SCREENING_RESULTS : "service-only writes"
  QUESTIONNAIRES ||--o| ONBOARDING_SUBMISSIONS : "referenced by"

  PROFILES {
    uuid user_id PK
    text display_name
    date date_of_birth
    smallint age_years
    numeric height_cm
    numeric weight_kg
    text timezone
    text onboarding_status
    text onboarding_step
    text onboarding_version
    timestamptz onboarding_completed_at
    text goal_preference
    timestamptz created_at
    timestamptz updated_at
  }
  ONBOARDING_DRAFTS {
    uuid user_id PK
    text current_step
    text questionnaire_version
    text schema_version
    jsonb answers
    text[] skipped_question_ids
    text goal_preference
    timestamptz created_at
    timestamptz updated_at
  }
  QUESTIONNAIRES {
    uuid id PK
    uuid user_id FK
    text kind
    text version
    text schema_version
    date period_start
    date period_end
    jsonb answers
    text[] skipped_question_ids
    text idempotency_key
    timestamptz submitted_at
    timestamptz created_at
  }
  ONBOARDING_SUBMISSIONS {
    uuid id PK
    uuid user_id FK
    text idempotency_key
    text request_hash
    uuid questionnaire_id FK
    text status
    jsonb response_payload
    timestamptz created_at
  }
  CONSENT_RECORDS {
    uuid id PK
    uuid user_id FK
    text purpose
    text decision
    text policy_version
    text capture_source
    text idempotency_key
    timestamptz captured_at
  }
  MENSTRUAL_CYCLES {
    uuid id PK
    uuid user_id FK
    date start_date
    date end_date
    text flow
    text source
    text notes
    timestamptz created_at
    timestamptz updated_at
  }
  DAILY_LOGS {
    uuid id PK
    uuid user_id FK
    date log_date
    smallint pelvic_pain
    text bleeding
    smallint fatigue
    text fatigue_level
    boolean period_started
    text[] symptoms
    text daily_impact
    text medication_taken
    timestamptz created_at
    timestamptz updated_at
  }
  WEARABLE_DAILY {
    uuid id PK
    uuid user_id FK
    date log_date
    text provider
    integer steps
    integer sleep_minutes
    integer resting_hr_bpm
    text source_record_id
    timestamptz imported_at
    timestamptz created_at
  }
  SCREENING_RESULTS {
    uuid id PK
    uuid user_id FK
    text model_version
    date window_start
    date window_end
    numeric score
    jsonb explanation
    text assessment_type
    text status
    jsonb result_summary
    boolean is_research_demo
    text dataset_version
    text feature_schema_version
    timestamptz created_at
  }
```

## Field-Level Data Dictionary

| Table | Column | Type | Null | Default / Constraint | Access (`authenticated`) |
| --- | --- | --- | --- | --- | --- |
| `profiles` | `user_id` | `uuid` PK FK | No | `auth.uid()` → `auth.users(id)` | `SELECT` only |
| `profiles` | `display_name` | `text` | Yes | `length 1..80` | `SELECT, INSERT, UPDATE` |
| `profiles` | `date_of_birth` | `date` | Yes | `1900-01-01..current_date`, mutually exclusive with `age_years` | `SELECT, INSERT, UPDATE` |
| `profiles` | `age_years` | `smallint` | Yes | `10..120`, mutually exclusive with `date_of_birth` | `SELECT, INSERT, UPDATE` |
| `profiles` | `height_cm` | `numeric(5,2)` | Yes | `90..240` (cm) | `SELECT, INSERT, UPDATE` |
| `profiles` | `weight_kg` | `numeric(5,2)` | Yes | `25..250` (kg) | `SELECT, INSERT, UPDATE` |
| `profiles` | `timezone` | `text` | Yes | `length 1..80` (IANA name) | `SELECT, INSERT, UPDATE` |
| `profiles` | `goal_preference` | `text` | Yes | `'tracking' \| 'assessment' \| 'both'` | `SELECT, INSERT, UPDATE` |
| `profiles` | `onboarding_step` | `text` | Yes | 9 approved step IDs | `SELECT, INSERT, UPDATE` |
| `profiles` | `onboarding_status` | `text` | No | `'not_started' \| 'in_progress' \| 'completed'` (default `'not_started'`) | `SELECT` only (RPC managed) |
| `profiles` | `onboarding_version` | `text` | No | `'v1'` (`length 1..50`) | `SELECT` only (RPC managed) |
| `profiles` | `onboarding_completed_at` | `timestamptz` | Yes | Non-null iff `onboarding_status = 'completed'` | `SELECT` only (RPC managed) |
| `profiles` | `created_at` / `updated_at` | `timestamptz` | No | `now()`; `updated_at` via trigger | `SELECT` only |
| `onboarding_drafts` | `user_id` | `uuid` PK FK | No | `auth.uid()` | Owner `SELECT, INSERT, UPDATE, DELETE` |
| `onboarding_drafts` | `current_step` | `text` | No | 8 pre-complete step IDs | Owner writable |
| `onboarding_drafts` | `questionnaire_version` / `schema_version` | `text` | No | `'v1'` (`length 1..50`) | Owner writable |
| `onboarding_drafts` | `answers` | `jsonb` | No | `'{}'`, JSON object | Owner writable |
| `onboarding_drafts` | `skipped_question_ids` | `text[]` | No | `'{}'` | Owner writable |
| `onboarding_drafts` | `goal_preference` | `text` | Yes | `'tracking' \| 'assessment' \| 'both'` | Owner writable |
| `questionnaires` | `id` | `uuid` PK | No | `gen_random_uuid()` | `SELECT` only |
| `questionnaires` | `user_id` | `uuid` FK | No | `auth.uid()` | `SELECT` only |
| `questionnaires` | `kind` | `text` | No | `'basic_onboarding' \| 'daily_checkin' \| 'historical_assessment'` | `SELECT, INSERT` (immutable) |
| `questionnaires` | `version` / `schema_version` | `text` | No | `length 1..50` | `SELECT, INSERT` |
| `questionnaires` | `period_start` / `period_end` | `date` | Yes | `period_end >= period_start` | `SELECT, INSERT` |
| `questionnaires` | `answers` | `jsonb` | No | Non-empty JSON object | `SELECT, INSERT` |
| `questionnaires` | `skipped_question_ids` | `text[]` | No | `'{}'` | `SELECT, INSERT` |
| `questionnaires` | `idempotency_key` | `text` | Yes | Unique per `(user_id, idempotency_key)` when non-null | `SELECT, INSERT` |
| `consent_records` | `id`, `user_id` | `uuid` | No | PK / FK `auth.uid()` | `SELECT` only |
| `consent_records` | `purpose` | `text` | No | `'terms_privacy' \| 'research' \| 'doctor_report_sharing'` | `SELECT, INSERT` (append-only) |
| `consent_records` | `decision` | `text` | No | `'granted' \| 'declined' \| 'withdrawn'` | `SELECT, INSERT` (no `UPDATE`/`DELETE`) |
| `consent_records` | `policy_version` | `text` | No | `length 1..50` | `SELECT, INSERT` |
| `consent_records` | `capture_source` | `text` | No | `'onboarding' \| 'settings' \| 'report_share' \| 'api'` | `SELECT, INSERT` |
| `consent_records` | `idempotency_key` | `text` | Yes | Unique per `(user_id, purpose, idempotency_key)` | `SELECT, INSERT` |
| `consent_records` | `captured_at` | `timestamptz` | No | `now()` | `SELECT` only |
| `menstrual_cycles` | `id`, `user_id` | `uuid` | No | PK / FK `auth.uid()` | `SELECT` only |
| `menstrual_cycles` | `start_date` | `date` | No | `>= '1900-01-01'`, `UNIQUE(user_id, start_date)` | Owner CRUD |
| `menstrual_cycles` | `end_date` | `date` | Yes | `>= start_date` | Owner CRUD |
| `menstrual_cycles` | `flow` | `text` | Yes | `'spotting' \| 'light' \| 'moderate' \| 'heavy'` | Owner CRUD |
| `menstrual_cycles` | `source` | `text` | No | `'patient_reported' \| 'onboarding' \| 'imported'` | Owner CRUD |
| `menstrual_cycles` | `notes` | `text` | Yes | `length <= 500` | Owner CRUD |
| `daily_logs` | `id`, `user_id` | `uuid` | No | PK / FK `auth.uid()` | `SELECT` only |
| `daily_logs` | `log_date` | `date` | No | Local calendar date, `UNIQUE(user_id, log_date)` | Owner CRUD |
| `daily_logs` | `pelvic_pain` | `smallint` | **Yes** | `0..10` (`NULL`=skipped, `0`=no pain) | Owner CRUD |
| `daily_logs` | `bleeding` | `text` | Yes | `'none' \| 'spotting' \| 'light' \| 'moderate' \| 'heavy'` | Owner CRUD |
| `daily_logs` | `fatigue` *(legacy)* | `smallint` | Yes | `0..10` (preserved intact, no auto-mapping) | Owner CRUD |
| `daily_logs` | `fatigue_level` *(canonical)* | `text` | Yes | `'none' \| 'mild' \| 'moderate' \| 'severe'` | Owner CRUD |
| `daily_logs` | `period_started` | `boolean` | Yes | Nullable | Owner CRUD |
| `daily_logs` | `symptoms` | `text[]` | Yes | Subset of 6 approved codes (`NULL`=unknown, `{}`=none) | Owner CRUD |
| `daily_logs` | `daily_impact` | `text` | Yes | `'none' \| 'a_little' \| 'some' \| 'a_lot'` | Owner CRUD |
| `daily_logs` | `medication_taken` | `text` | Yes | `'yes' \| 'no' \| 'prefer_not_to_answer'` | Owner CRUD |
| `wearable_daily` | `steps`, `sleep_minutes`, `resting_hr_bpm`, `source_record_id`, `imported_at` | numeric/text/ts | Yes | Unique `(user_id, log_date, provider)`, `>=1` measurement | `SELECT` only (`service_role` writes) |
| `screening_results` | `score` | `numeric` | **Yes** | `0..1` when present; nullable for descriptive outputs | `SELECT` only (`service_role` writes) |
| `screening_results` | `assessment_type`, `status`, `result_summary`, `is_research_demo`, `dataset_version`, `feature_schema_version` | text/jsonb/bool | — | Controlled enums & object check | `SELECT` only (`service_role` writes) |
| `onboarding_submissions` | `id`, `user_id`, `idempotency_key`, `request_hash`, `questionnaire_id`, `status`, `response_payload` | mixed | No | `UNIQUE(user_id, idempotency_key)` | `SELECT` only (RPC managed) |

## Atomic Onboarding RPC

`public.complete_onboarding(...)` (`SECURITY DEFINER`, pinned `search_path = ''`, `EXECUTE` granted only to `authenticated, service_role`) verifies `auth.uid()`, acquires a transaction-level advisory lock on `(user_id, idempotency_key)`, enforces idempotent replay vs. `23505` conflict on mismatched payload hashes, and atomically writes `profiles`, `questionnaires`, `consent_records`, optional `menstrual_cycles`, deletes `onboarding_drafts`, and logs `onboarding_submissions`.

## Indexes

- `questionnaires_history`: `(user_id, created_at desc)`
- `questionnaires_user_kind_created_idx`: `(user_id, kind, created_at desc)`
- `questionnaires_user_idempotency_uidx`: unique partial `(user_id, idempotency_key) where idempotency_key is not null`
- `daily_logs_user_date_desc_idx`: `(user_id, log_date desc)`
- `consent_records_user_purpose_time_idx`: `(user_id, purpose, captured_at desc)`
- `consent_records_user_idempotency_uidx`: unique partial `(user_id, purpose, idempotency_key) where idempotency_key is not null`
- `menstrual_cycles_user_start_desc_idx`: `(user_id, start_date desc)`
- `screening_results_history`: `(user_id, created_at desc)`

## Planned Future Tables (Not Yet Migrated)

`clinical_assessments`, `model_versions`, `health_reports`, and `audit_logs` remain planned for later milestones (clinician sharing, report PDFs, and ML governance) and are intentionally deferred until required.
