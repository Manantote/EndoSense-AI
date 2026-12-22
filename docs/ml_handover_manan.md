# Machine Learning & Research Handover — Manan

**Purpose:** Define the exact data boundary, available features, missingness rules, consent gates, and proposed inference integration contract between EndoSense AI's backend/database and the ML/research pipelines owned by Manan.  
**Important:** No ML code, datasets, or model-training pipelines were modified or invented. All patient-facing outputs remain descriptive until formal validation and approval.

---

## 1. Two Separate Engines (Architecture Boundary)

| Engine | Purpose | Data Source | Current Status |
| --- | --- | --- | --- |
| **Engine 1 — Personalized Statistical Monitoring** | Individual descriptive summaries (logged days, pain average of recorded days, symptom frequency, cycle elapsed day). | Authenticated patient's own `daily_logs`, `menstrual_cycles`, optional `wearable_daily`. | Deterministic logic exists in prototype frontend (`healthAnalytics.ts`); backend `/patient/summary` planned. |
| **Engine 2 — Experimental Research Classifier** | Questionnaire-based endometriosis/research exploration on verified datasets. | Only **separately consented, eligible, version-aligned** features from `questionnaires` (never auto-merged across unrelated datasets). | Pending Manan's dataset verification, feature compatibility sign-off, and offline MLflow evaluation. |

Urgent medical guidance is **always independent** of Engine 1 and Engine 2.

---

## 2. Available Database Tables & Feature Inventory (V2 Schema)

| Table | Key Fields & Units | Type / Allowed Values | Missingness Semantics | Notes for Research |
| --- | --- | --- | --- | --- |
| `profiles` | `date_of_birth` / `age_years` (years), `height_cm` (cm), `weight_kg` (kg), `timezone` (IANA), `goal_preference` | Mutually exclusive `date` / `smallint 10..120`; `numeric(5,2)`; `'tracking'\|'assessment'\|'both'` | `NULL` = skipped/unknown; never synthesize DOB from age | Identity fields (`display_name`, `user_id`) **must be excluded** from ML features. `goal_preference` is UX routing only. |
| `questionnaires` | `kind`, `version`, `schema_version`, `period_start`, `period_end`, `answers` (`jsonb`), `skipped_question_ids` (`text[]`), `submitted_at` | `kind` ∈ `'basic_onboarding' \| 'daily_checkin' \| 'historical_assessment'` | Omitted / `null` + `skipped_question_ids` = skipped; `'prefer_not_to_say'` = explicitly declined | Immutable history (client `DELETE` revoked). **Reuse answers only when definition, unit, population, and recall period match.** |
| `daily_logs` | `log_date` (local `date`), `pelvic_pain` (0–10), `bleeding`, `fatigue_level`, legacy `fatigue` (0–10), `period_started` (`bool`), `symptoms` (`text[]`), `daily_impact`, `medication_taken` | `pelvic_pain`: `smallint 0..10` or `NULL`; `bleeding`: `'none'\|'spotting'\|'light'\|'moderate'\|'heavy'`; `fatigue_level`: `'none'\|'mild'\|'moderate'\|'severe'`; `symptoms` ⊆ 6 codes; `daily_impact`: `'none'\|'a_little'\|'some'\|'a_lot'`; `medication_taken`: `'yes'\|'no'\|'prefer_not_to_answer'` | `NULL` = skipped; `0` = explicit zero pain; `symptoms = NULL` = unanswered vs `'{}'` = explicitly no symptoms | **Never silently convert** legacy numeric `fatigue` (`0..10`) to categorical `fatigue_level`. Never impute missing days as `0`. |
| `menstrual_cycles` | `start_date`, `end_date` (`>= start_date`), `flow`, `source` | `flow`: `'spotting'\|'light'\|'moderate'\|'heavy'`; `source`: `'patient_reported'\|'onboarding'\|'imported'` | `end_date = NULL` = ongoing/unknown | Do NOT infer cycle starts from bleeding alone or assume 28-day cycles. |
| `wearable_daily` | `log_date`, `provider`, `steps`, `sleep_minutes` (0–1440), `resting_hr_bpm` (>0), `source_record_id`, `imported_at` | Integer counts / `timestamptz` | Absent row / `NULL` = no measurement (never invent defaults) | Service-role writes only. Keep clearly labeled as wearable-sourced. |
| `screening_results` | `assessment_type`, `status`, `model_version`, `dataset_version`, `feature_schema_version`, `window_start`, `window_end`, `score` (nullable `0..1`), `result_summary`, `explanation`, `is_research_demo` | `assessment_type` ∈ `'statistical_summary'\|'descriptive_symptom_summary'\|'research_classifier'`; `is_research_demo` defaults `true` | `score = NULL` valid for descriptive-only outputs | Service-role writes only. Unvalidated research outputs must stay `is_research_demo = true`. |

---

## 3. Target Leakage & Scientific Validity Warnings

- **CRITICAL — Diagnosis leakage:** `answers.has_diagnosed_condition` and `answers.diagnosed_conditions_detail` directly reveal existing diagnoses (e.g., endometriosis, PCOS). **Exclude from predictive features** when predicting diagnosis status.
- **Medication leakage:** `taking_medications` / `medications_detail` / `medication_taken` may reflect post-diagnosis hormonal therapy or analgesia; evaluate explicitly in leakage audits.
- **Category loss:** `usual_period_duration_category` (`1-2 days`, `3-4 days`, `5 days`, `6-7 days`, `8+ days`) is ordinal/categorical, not exact integer days.
- **No silent dataset merging:** Keep datasets independent unless provenance, units, population, coding, recall period, and missingness pass documented compatibility review.
- **Evaluation integrity:** Perform splits by patient/subject (no same-patient leakage across train/test), evaluate offline, and track candidate versions + feature schema versions in MLflow. Clinician feedback **never** triggers automatic retraining or promotion.

---

## 4. Research Consent & Governance Gate

Before any patient record can be exported or used for research:
1. Check the **latest** row per user in `public.consent_records` where `purpose = 'research'` (ordered by `captured_at desc`).
2. Only include users whose latest decision is **`'granted'`** (never `'declined'` or `'withdrawn'`, and never assume consent when absent).
3. Record `policy_version`, `dataset_version`, and `feature_schema_version` alongside provenance metadata.
4. Direct identifiers (`email`, `display_name`, raw `user_id`) stay outside research feature tables; use a separately governed linkage policy.

---

## 5. Proposed Inference API Integration Boundary

Planned endpoint (not yet implemented until model & contract are approved):

- `POST /api/v1/research/demo-classifications` (isolated research-only endpoint; clearly tagged `is_research_demo: true`, never surfaced as a diagnosis).
- Expected model wrapper contract from Manan:
  - Input: strictly versioned feature dict keyed by `feature_schema_version`, preserving `None` for missing values (model pipeline owns explicit imputation).
  - Output: `{ model_version, dataset_version, feature_schema_version, score (nullable float 0..1), explanation (dict, e.g., experimental SHAP metadata), status: "experimental" }`.
  - Backend persists result to `public.screening_results` via server-side `service_role` only, keeping patient-facing views descriptive until validation.
