# Questionnaire & Daily Log Validation Parity Matrix (`v1`)

Shared machine-readable fixture: [`supabase/tests/validation_parity_fixtures.json`](../supabase/tests/validation_parity_fixtures.json)  
Verified identically in FastAPI (`backend/tests/test_validation_parity.py`: **17/17 passed**) and PostgreSQL (`public.check_basic_answers_v1()` via PGlite: **17/17 passed**).

| Field | Instrument / Version | Type | Required / Optional | Nullable | Permitted Values / Bounds | FastAPI Validation | PostgreSQL Validation | Missing / Special Semantics |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `menarche_age_years` | `basic_onboarding` `v1` | integer | Optional | Omitted | `7..25` (strict int; rejects strings/bools) | `answer_contract.py` | `check_basic_answers_v1` | Omitted ± `skipped_question_ids` |
| `last_period_start_date` | `basic_onboarding` `v1` | ISO date `YYYY-MM-DD` | Optional | Omitted | `1900-01-01..local today` | `calendar_date()` (caller TZ) | `Pacific/Kiritimati` ceiling + `complete_onboarding` caller TZ | Never inferred |
| `usual_period_duration_category` | `basic_onboarding` `v1` | string enum | Optional | Omitted | `1-2 days`, `3-4 days`, `5 days`, `6-7 days`, `8+ days` | `CHOICES` | `check_basic_answers_v1` | Category preserved as string |
| `cycle_regularity` | `basic_onboarding` `v1` | string enum | Optional | Omitted | `Yes`, `No`, `Sometimes` | `CHOICES` | `check_basic_answers_v1` | Required when `usual_cycle_length_days` present |
| `usual_cycle_length_days` | `basic_onboarding` `v1` | integer | Conditional | Omitted | `15..90` (strict int) & regularity ∈ `{Yes, Sometimes}` | `answer_contract.py` | `check_basic_answers_v1` | No default `28` |
| `usual_flow` | `basic_onboarding` `v1` | string enum | Optional | Omitted | `light`, `moderate`, `heavy` | `CHOICES` (`medium` rejected) | `check_basic_answers_v1` + RPC wrapper | No default `moderate` |
| `has_diagnosed_condition` | `basic_onboarding` `v1` | string enum | Optional | Omitted | `Yes`, `No`, `Prefer not to say` | `CHOICES` | `check_basic_answers_v1` | ML leakage warning — do not use as target predictor |
| `diagnosed_conditions_detail` | `basic_onboarding` `v1` | non-blank string | Conditional (`Yes`) | Omitted | `trim(v) != ''` | `DETAILS` | `check_basic_answers_v1` | Sensitive free text |
| `taking_medications` | `basic_onboarding` `v1` | string enum | Optional | Omitted | `Yes`, `No` | `CHOICES` | `check_basic_answers_v1` | Separate from daily `medication_taken` |
| `medications_detail` | `basic_onboarding` `v1` | non-blank string | Conditional (`Yes`) | Omitted | `trim(v) != ''` | `DETAILS` | `check_basic_answers_v1` | Sensitive free text |
| `family_history_reproductive` | `basic_onboarding` `v1` | string enum | Optional | Omitted | `Yes`, `No`, `Prefer not to say` | `CHOICES` | `check_basic_answers_v1` | PR #6 key alignment pending review |
| `reproductive_stage` | `basic_onboarding` `v1` | string enum | Optional | Omitted | 6 approved UI strings | `CHOICES` | `check_basic_answers_v1` | Optional |
| `onboarding_skipped_all_optional` | `basic_onboarding` `v1` | boolean | Conditional | Omitted | `true` only when zero active answers present | `MARKER` | `check_basic_answers_v1` | Prevents empty `{}` JSON |
| `goal_preference` | profile / RPC | string enum | Required at completion | Nullable pre-completion | `tracking`, `assessment`, `both` | `normalize_goal` | `profiles_goal_preference_valid` | UX routing only |
| `onboarding_status` | profile | string enum | System-managed | Not null | `not_started`, `in_progress`, `completed` | Rejected from client (`extra="forbid"`) | Column grants revoked; RPC-only | Immutable after completion |
| `pelvic_pain` | `daily_logs` | smallint | Optional | Nullable | `0..10` | `strict=True, ge=0, le=10` | `CHECK (0..10)` | `NULL`=skipped, `0`=explicit no pain |
| `bleeding` | `daily_logs` | string enum | Optional | Nullable | `none`, `spotting`, `light`, `moderate`, `heavy` (`Medium` mapped) | `normalize_bleeding` | `CHECK` 5 values | `NULL`=not recorded |
| `fatigue_level` | `daily_logs` | string enum | Optional | Nullable | `none`, `mild`, `moderate`, `severe` | `normalize_fatigue_level` | `CHECK` 4 values | Legacy `fatigue` `0..10` preserved separately |
| `symptoms` + `symptoms_confirmed` | `daily_logs` | `text[]` + `boolean` | Optional | Both nullable | 6 approved codes; `symptoms_confirmed=true` requires `symptoms IS NOT NULL` | `DailyLogUpsertRequest` model validator | `daily_logs_symptoms_valid` + `daily_logs_symptoms_confirmed_valid` | `NULL`=Not recorded; `[]+true`=No symptoms reported; `[]+NULL`=Symptom information unavailable (legacy ambiguous) |
| `daily_impact` | `daily_logs` | string enum | Optional | Nullable | `none`, `a_little`, `some`, `a_lot` | `normalize_daily_impact` | `CHECK` 4 values | `NULL`=not recorded |
| `medication_taken` | `daily_logs` | string enum | Optional | Nullable | `yes`, `no`, `prefer_not_to_answer` | `normalize_medication_taken` | `CHECK` 3 values | `NULL`=not recorded |
| `purpose` / `decision` / `policy_version` | `consent_records` | string enums | Required | Not null | `terms_privacy\|research\|doctor_report_sharing`; `granted\|declined\|withdrawn`; `v1` | `ConsentCreateRequest` (`Literal["v1"]`) | `CHECK` constraints | Append-only; client has no `UPDATE`/`DELETE` |
