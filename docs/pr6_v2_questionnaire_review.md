# PR #6 and V2 questionnaire review

Baseline **test-all-prs · c1b1a29**. Evidence is local source, SQL definitions and fictional model tests. Hosted schema and patient rows were not queried. V2 names the database migration. Current UI wire versions are both **v1**.

**Source key** — F = frontend/src, O = F/pages/onboarding/OnboardingFlow.tsx, S = F/components/onboarding/steps, D = F/pages/patient/Dashboard.tsx, C = F/services/apiClient.ts, B = backend/app, R = B/api/v1, V1 = supabase/migrations/20261215000100_endosense.sql, V2 = supabase/migrations/20261221000100_endosense_v2.sql. Routes below share /api/v1. Line anchors refer to this checkout.

## 1. Executive summary

The mentor's update is a contract reconciliation. PR #6 contains documentation only. The merged patient implementation relies on static controls, flexible JSON answers and a separate typed daily log. V2 does not supply a clinical question registry. Prior findings H02, H03 and H07 from [Task 1](patient_application_review_c1b1a29.md) remain relevant. Preserve uncertainty in old records.

## 2. PR #6 overview

[GitHub PR #6](https://github.com/Manantote/EndoSense-AI/pull/6) — **docs: add draft questionnaire data contract and field mapping**. The [GitHub API](https://api.github.com/repos/Manantote/EndoSense-AI/pulls/6) reported open, unmerged, draft=false, docs/questionnaire-data-contract → main. The document itself remains a draft awaiting frontend, backend, ML and clinical review. Its description separates three instruments, proposes missingness conventions and leaves schema, privacy, clinical and research decisions open.

The [reviews](https://api.github.com/repos/Manantote/EndoSense-AI/pulls/6/reviews), [issue comments](https://api.github.com/repos/Manantote/EndoSense-AI/issues/6/comments) and [inline comments](https://api.github.com/repos/Manantote/EndoSense-AI/pulls/6/comments) returned no entries. No outstanding review discussion was visible. This does not establish approval. docs/pr6_review.md:3–7 is an earlier local assessment, not a posted review.

## 3. Files and changes introduced

The [single commit](https://github.com/Manantote/EndoSense-AI/commit/8af40a449eac9450690ce0a196a57568b28f39eb) has the PR title and parent 1e6f6a8. GitHub's [file list](https://api.github.com/repos/Manantote/EndoSense-AI/pulls/6/files) and git show identify only docs/questionnaire_data_contract.md, added with 70 lines. No modified or removed files, migration, API, frontend or test change. git ls-remote confirmed refs/pull/6/head. Local pr-6-test and test-all-prs contain the commit. git diff against HEAD for that file was empty. Local origin/main at d9c23d8 lacks it. The compared frontend/src, backend/app and supabase trees match origin/main. The current branch contains the complete PR change independently of GitHub merge status.

## 4. Current V2 questionnaire architecture

OnboardingFlow owns typed React state. Step components define fixed prompts. The builder emits dynamic JSON keys and a skip array. Draft upsert and transactional completion are separate. Generic FastAPI create/list/detail supports three kinds without a patient historical UI. The dashboard uses typed daily rows instead. There is no downloaded schema, dynamic form renderer or approved historical field inventory.

## 5. Complete questionnaire field inventory

**Counting rule.** F/types/onboarding.ts:8–61 declares 20 state properties. Seven are profile, goal or consent fields. The other 13 are mapped by O:44–77. Twelve have controls and one is unrendered. Thus 19 onboarding inputs are reachable across all branches, including conditional ones. Six daily inputs are separate. The all-skipped marker, draft metadata, identifiers, timestamps and version tags are not additional questions. There is no closed SQL list of questionnaire keys or implemented historical question set.

### Basic onboarding answer keys

The ID column is the actual JSON key used for answers and skips. No separate runtime ID catalogue exists. All rows below start as empty strings in React, are optional and can be left blank. Blank values are omitted from answers and included in skipped_question_ids. This happens automatically without a dedicated skip action. A nonblank value is carried under the same ID in API answers and PostgreSQL questionnaires.answers JSONB, or onboarding_drafts.answers for checkpoints. Types and choices below describe the UI. The API and database do not enforce these per-key domains. M = S/MenstrualHistoryStep.tsx, H = S/HealthQuestionsStep.tsx.

| Category and source | Prompt or placeholder | React field | ID in API and JSONB | Value, dependency and current validation |
|---|---|---|---|---|
| Menstrual M:50–60 | Age at first period | firstPeriodAge | menarche_age_years | Numeric string → JSON number, 7–25 years when supplied. No explicit integer test in O. |
| Menstrual M:70–77 | When did your last period start? | lastPeriodDate | last_period_start_date | Local YYYY-MM-DD string, checked against current instant using local noon. Also top-level date for cycle insert. |
| Menstrual M:87–102 | How long does your period last? | periodDurationDays | usual_period_duration_category | String enum 1-2 days, 3-4 days, 5 days, 6-7 days, 8+ days. Category even when a label includes a number. |
| Menstrual M:113–126 | Are your periods regular? | periodsRegular | cycle_regularity | String Yes, No or Sometimes, preserved verbatim. |
| Menstrual M:137–149 | Usual cycle length (days) | cycleLengthDays | usual_cycle_length_days | Numeric string → number, 15–90 days. Visible for Yes or Sometimes. Serialization and validation do not check visibility. |
| Menstrual M:13,158–168 | How would you describe your flow? | flowLevel | usual_flow | Light, Moderate or Heavy → lowercase string. Selection can be cleared. Also top-level flow. |
| Health H:55–65 | Have you been diagnosed with PCOS, endometriosis, thyroid disorders, or any other condition? | diagnosedConditions | has_diagnosed_condition | String Yes, No or Prefer not to say. |
| Health H:71–76 | Please specify condition(s) (optional) | diagnosedConditionsDetail | diagnosed_conditions_detail | Trimmed text only when diagnosedConditions is Yes. No field-specific length limit in answer schema. |
| Health H:89–98 | Are you currently taking any medications? | takingMedications | taking_medications | String Yes or No. |
| Health H:105–110 | List medications or supplements (optional) | takingMedicationsDetail | medications_detail | Trimmed text only when takingMedications is Yes. |
| Health H:124–133 | Family history of reproductive conditions? | familyHistory | family_history_reproductive | String Yes, No or Prefer not to say. |
| Health O:70,107 | No rendered prompt found | familyHistoryDetail | family_history_detail | Trimmed text gated by Yes. Hydratable from draft. Normally blank even when applicable. |
| Health H:150–164 | Current reproductive stage | reproductiveStage | reproductive_stage | String Regular menstruating, Trying to conceive, Pregnant, Postpartum, Perimenopause / Menopause or Prefer not to say. |

O:74–76 injects the boolean onboarding_skipped_all_optional=true when no mapped answer exists. It also appears in early drafts. It is transport metadata, not a reported health fact. O:80–111 reconstructs strings and selected flow labels but does not restore the reason for a missing answer.

### Profile, goal and consent alongside the questionnaire

These have no separate questionnaire IDs. The API names identify the properties. O:177–194 stores draft fields in JSONB, including unparsed strings. O:282–301 sends typed completion fields. V2:558–688 routes them outside the final answer object.

| Prompt and source | FE property → draft key | Completion → database | Default, requiredness and checks |
|---|---|---|---|
| Name · S/BasicInfoStep.tsx:30–41 | fullName → draft_display_name | display_name → profiles.display_name text | Empty or preferred name from Auth. Required, trimmed, API 1–80. |
| Age or date of birth · BasicInfoStep:49–60 | ageOrDob → draft_age_or_dob | age_years smallint OR date_of_birth date → profiles | Blank allowed → both null. Integer 10–120 or YYYY-MM-DD from 1900-01-01 through today. O:21–41 uses local noon. API rejects both together. |
| Height · BasicInfoStep:68–81 | heightCm → draft_height_cm | height_cm → profiles numeric(5,2) | Empty → null, optional, 90–240 cm. |
| Weight · BasicInfoStep:89–102 | weightKg → draft_weight_kg | weight_kg → profiles numeric(5,2) | Empty → null, optional, 25–250 kg. |
| What would you like to focus on? · S/GoalSelectionStep.tsx:60–77 | goalPreference → separate goal_preference column | goal_preference → profiles text | Empty → null in draft. Required for completion. tracking, assessment, both. |
| I accept the EndoSense Privacy Agreement (v1) · S/ConsentStep.tsx:44–55 | termsPrivacyAccepted → draft_terms_privacy_accepted | terms_privacy_accepted → consent_records terms_privacy granted | Boolean false initially. Must be true to complete. |
| Optional research participation · ConsentStep:66–98 | researchConsentDecision → draft_research_consent_decision | research_consent_decision → consent_records research | Blank → null, no event. Optional granted or declined. Later withdrawn is a separate consent event. |

### Daily check-in, separate from questionnaire JSON

F/components/dashboard/CheckInDialog.tsx:7–14,72–190 initializes an Entry. C:225–235,284–292 transforms between UI and API. B/schemas/common.py:39–84,95–159 normalizes labels. B/schemas/daily_log.py:24–85 and V1:38–56, V2:172–218 define storage. All six answers are optional and independent. Their SQL columns are nullable. Omitted daily request properties default to null in Pydantic.

| Prompt | Entry field and initial state | API and daily_logs column | Type and allowed values |
|---|---|---|---|
| Bleeding level | bleeding null | bleeding | Text None, Spotting, Light, Medium, Heavy → none, spotting, light, moderate, heavy. |
| Pelvic pain | pain null | pelvic_pain | Smallint 0–10. Skip restores null. Zero means a reported absence. |
| Other symptoms | symptoms [] | symptoms | text[] or null. Cramps, Back pain, Bloating, Painful bowel movements, Painful urination, Nausea → cramps, back_pain, bloating, painful_bowel_movements, painful_urination, nausea. API deduplicates. No explicit none control. |
| Fatigue | fatigue null | fatigue_level | Text None, Mild, Moderate, Severe → lowercase. |
| Impact on daily activities | impact null | daily_impact | Text None, A little, Some, A lot → none, a_little, some, a_lot. |
| Pain medication | medication null | medication_taken | Text Yes, No, Prefer not to answer → yes, no, prefer_not_to_answer. |

Entry.date is the local day and becomes the required log_date path and SQL date key. Two more nullable daily fields have no current controls, fatigue smallint 0–10 and period_started boolean. The UI name fatigue maps to fatigue_level, never to the legacy number.

## 6. Version management

V1:20–31 already required version text and nonempty object answers. V2:126–151 adds kind (default basic_onboarding), schema_version (default v1), periods, submitted_at, skipped IDs and an optional idempotency key. Lines 136–139 backfill schema_version from version and submitted_at from created_at. Existing version strings remain, but defaulting kind and copying a version do not prove the old instrument or original submission time. No deployed historical versions or record counts were inspected.

O:189–190,291–292 hardcodes v1 for questionnaire_version and schema_version. There is no version picker. Draft and completion models default both to v1. Generic create requires questionnaire_version and defaults schema_version to v1. R/questionnaires.py:19–33,47–58 maps questionnaire_version ↔ version. V2:583,600–619 stores the questionnaire version on the profile and both tags on each response. V2:160–167 limits ordinary patients to reading and inserting questionnaire rows. GET returns stored tags. No registry checks kind/version pairs or translates earlier answers. O:140–154 restores known values without inspecting either draft version, so a subsequent v1 checkpoint can discard unknown keys and relabel data. New strings fit the columns, but safe compatibility is unproven.

## 7. Response-state analysis

| Response state | Frontend value | API value | Database value | Current behaviour | Expected behaviour (proposal) |
|---|---|---|---|---|---|
| Positive | Yes | "Yes" | JSON string | Retained | Preserve exact versioned choice |
| Negative | No | "No" | JSON string | Retained | Never derive from absence |
| Decline | Prefer not to say | Same literal | JSON string | Retained on supported items | Distinct from No and missing |
| Intentionally left blank | Empty string | Key omitted, ID in skips | Absent key + text[] ID | Intent not recorded | Reserve skip for an explicit action |
| Unvisited | Empty string | Same as blank | Same as blank | Early draft already flags skips | Absent, no skip ID, preserve step |
| Not applicable | Detail parent No | Detail omitted, ID in skips | Same as blank | No dedicated state | Derive only from versioned parent rule |
| Not presented | No family detail control | Usually skipped | Same as blank | Indistinguishable from skip | Exclude unrendered item from expected coverage |
| Hidden cycle length | Old nonempty string | Number may still be sent | JSON number | Parent change does not clear value | Suppress inapplicable value, reject contradiction |
| Explicit JSON null | No normal mapped UI output | Nested null accepted | JSON null inside object | Distinct from absent in storage, often lost on hydration | Define by version, reject unspecified nulls |
| Empty string or false inside answers | Blank omitted by UI, no boolean No | Direct API accepts either | JSON string or boolean | No key validation | Reject wrong type, preserve genuine booleans |
| Daily pain skipped / zero | null / 0 | null / 0 | SQL NULL / 0 | Distinct in chart and report | Retain |
| Daily symptoms unanswered | [] | [] | Empty SQL array | H02 collapses missing into none | null → SQL NULL |
| Daily symptoms explicitly absent | No independent control | [] supported | Empty SQL array | Same as untouched | Require affirmative none |
| Existing symptoms unknown | DTO null becomes [] | [] on resave | May replace SQL NULL | Meaning lost on read then write | Preserve null through editor |
| Omitted daily property | No control | Omitted → model null | SQL NULL on merge if applied | H03 can clear a value | Omit to preserve, explicit null to clear |
| No daily entry | No row | Absent in list | No row | Date gap | Keep separate from an empty record |

Evidence comes from O:44–111,173–194, C:225–235,284–292, B/schemas/daily_log.py:24–44 and R/daily_logs.py:63–72. Database effects are inferred from definitions. Existing empty arrays or historical skip lists cannot establish intent retrospectively.

## 8. Frontend validation review

O:216–253 validates name and nonblank numeric/date fields when advancing. O:256–305 rechecks terms, goal and age on final submit. It does not rerun all step checks. Only name, terms and goal block ordinary progression when blank. O:173–206 checkpoints on navigation, including backward transitions. O:44–77 checks emptiness without tracking which controls were shown. O:80–111 uses string casts rather than validating hydrated enum values.

## 9. Backend validation review

All paths use the authenticated caller. B/api/dependencies.py supplies identity and the PostgREST client. B/schemas/common.py:11–37 defines kinds, steps and controlled labels. B/schemas/questionnaire.py:14–48 and B/schemas/onboarding.py:21–128 forbid unknown request envelope properties but type answers as dict[str, Any] and skipped_question_ids as list[str] default []. Generic creation and completion require nonempty answers. Draft permits {}. No check prevents an ID from appearing in both sets. Top-level dates and flow may disagree with duplicated answer values.

| Method and path | Request | Response |
|---|---|---|
| GET /patient/onboarding | No body | exists, current_step, questionnaire_version, schema_version, answers, skipped_question_ids, goal_preference, updated_at. Absent row gives exists=false with defaults. |
| PUT /patient/onboarding | Required step from welcome, about, consent, basic, menstrual, health, goals, review. Optional versions, answers, skips and nullable goal. | Same draft shape. R/onboarding.py:58–96 separately updates profile step. |
| POST /patient/onboarding/complete | Required idempotency_key 8–128, display_name 1–80, goal_preference, answers, terms_privacy_accepted true. Optional age or DOB, height, weight, timezone 1–80, versions, skips, terms_policy_version and research_policy_version default v1, research_consent_decision, last_period_start_date and usual_flow. | 200 receipt with status, onboarding_status, onboarding_completed_at, goal_preference, questionnaire_id, initial_cycle_id nullable, idempotency_key and replayed. R/onboarding.py:99–139. |
| POST /questionnaires | Required kind, questionnaire_version and answers. Optional schema_version, period_start, period_end, skipped_question_ids, idempotency_key. | 201 full response with id, user_id, kind, questionnaire_version, schema_version, periods, answers, skips, idempotency_key, submitted_at and created_at. |
| GET /questionnaires and GET /questionnaires/{questionnaire_id} | Optional kind, limit 1–100 default 20 and offset ≥0 for list. UUID for detail. | Owner list newest created first or a single response. Missing or unowned detail gives 404. R/questionnaires.py:62–105. |
| GET /patient/daily-logs and PUT /patient/daily-logs/{log_date} | Optional from, to, limit 1–366 and offset for GET. PUT body contains nullable daily fields. | List or one row with id, log_date, daily columns, created_at and updated_at. No questionnaire version. |

## 10. Database validation review

V1:20–31 and V2:126–167 define public.questionnaires. id is a generated UUID PK. user_id is a required UUID default auth.uid() referencing auth.users(id) on delete cascade. created_at and submitted_at are required timestamptz default now(). kind permits basic_onboarding, daily_checkin or historical_assessment. version and schema_version are required text of length 1–50. period_start and period_end are nullable dates. End requires start and cannot precede it. answers is required nonempty JSONB object. skipped_question_ids is required text[] default empty. idempotency_key is optional text of length 1–128 with a partial unique index per user for non-null keys. No per-item JSON type, skip uniqueness, disjointness or approved-version constraint exists.

V2:260–310 defines one onboarding_drafts row per auth user UUID with owner RLS, current_step text default consent, two version strings, answers object default {}, skipped IDs default empty, optional goal and timestamps. V2:409–432 defines onboarding_submissions with questionnaire FK, per-user key, request hash and stored response. V2:446–735 complete_onboarding resolves auth.uid(), verifies core values, locks by owner and key, replays matching requests, upserts profile, inserts basic_onboarding and consent events, optionally records a cycle when a date exists, clears the draft and writes a receipt. A different key can create another record. The direct generic insert does not perform these side effects. Owner grants and RLS do not validate answer meaning.

## 11. Questionnaire data flow diagram

```mermaid
flowchart TD
  A[Step controls] --> B[OnboardingData in React]
  B --> C[buildQuestionnaireAnswers]
  C --> D[PUT patient/onboarding]
  D --> E[Draft model and upsert]
  E --> F[(onboarding_drafts)]
  F --> G[GET draft and draftAnswersToData]
  G --> B
  C --> H[POST patient/onboarding/complete]
  H --> I[Completion model and complete_onboarding RPC]
  I --> J[(questionnaires)]
  I --> K[(profiles and consent_records)]
  I --> L[(optional menstrual_cycles)]
  I --> M[Receipt and CompleteStep]
  N[Generic POST questionnaires] --> O[QuestionnaireCreateRequest]
  O --> J
  J --> P[Owner GET list or detail API only]
  Q[CheckInDialog Entry] --> R[PUT daily-logs by date]
  R --> S[DailyLogUpsertRequest and merge]
  S --> T[(daily_logs)]
  T --> U[GET logs and dailyLogDtoToEntry]
  U --> V[Dashboard]
  V --> Q
  K -->|profile only| V
  L --> V
  V --> W[ReportDialog]
```

C:248–292 mediates the patient calls. Completion returns a receipt, not hydrated answers. No edge connects questionnaire history to the dashboard or report. Draft retrieval returns skipped IDs but the hydration function consumes answers and goal only.

## 12. Daily symptom tracking review

D:157–171 GETs /patient/daily-logs for today and the previous 30 days, limit 31. R/daily_logs.py:18–48 filters the verified owner and dates. C:225–235 maps each row to Entry. D:230,484 selects today's entry and mounts CheckInDialog with it. There is no past-date edit selector. The API itself accepts a date path.

**H02.** CheckInDialog.tsx:7–14 starts symptoms at []. Lines 123–136 toggle a list with no explicit none. C:231 reads null as [], and C:289 emits [] whenever the list is empty. Backend normalize_symptoms preserves None versus [] and deduplicates known codes. V2:183–194 allows both SQL NULL and an empty text array. Missingness is lost before PostgreSQL. Pain and bleeding use independent nullable controls.

**H03.** CheckInDialog.tsx:29–54 submits the whole editor snapshot. C:284–292 sends six fields, excluding legacy fatigue and period_started. R/daily_logs.py:51–72 uses one PUT for creation and editing. model_dump(mode="json") adds omitted defaults, then db.insert uses merge_duplicates on user_id,log_date. B/services/supabase_client.py:99–123 builds the PostgREST request. It is an upsert of serialized columns, not a delete/reinsert or a changed-fields patch. A previously set legacy number or boolean can be replaced by null. Serialization was reproduced. No live overwrite was attempted.

D:194–199 replaces the matching date with the returned DTO. F/services/healthAnalytics.ts:5–28 counts rows and preserves null pain gaps. F/components/dashboard/ReportDialog.tsx:26–66 shows recent pain, bleeding and cycle information. Neither the chart nor report reconstructs symptom-list intent or reads questionnaire answers. A blank saved row can count toward weekly coverage.

## 13. Data contract inconsistencies

| Contract requirement | Documented behaviour | Implemented behaviour | Mismatch | Recommended correction |
|---|---|---|---|---|
| Instrument scope | PR draft lines 3–13 describes earlier prototype | Active daily and onboarding screens | Stale status | Separate current UI from proposed history |
| Required fields and defaults | PR lines 45–54 and docs/database_compatibility_audit.md:28–31 describe blockers and defaults | Empty cycle and flow, optional health | Resolved defaults, stale labels | Document actual checks and reconcile asterisks |
| Profile | PR lines 18–21 leaves age-band and measures open | Age XOR DOB, measurements in profile | Placement resolved | Keep nullable types |
| Goals | PR line 34 proposes array | One scalar tracking, assessment or both | Shape and tokens differ | Adopt current scalar |
| Family history | PR and docs/pr6_review.md:16 discuss longer key | family_history_reproductive plus unrendered detail | ID mismatch | Register aliases only after review |
| Regularity and flow | docs/api_contract.md:61–74 uses regular and Medium | Yes/No/Sometimes and lowercased usual flow | Example differs from UI | Separate aliases from emitted values |
| Missingness | docs/questionnaire.md:11,19 expects explicit states and version validation | Blank or hidden becomes skipped, generic JSON accepts arbitrary values | Intent and enforcement missing | Define version rules |
| Decline | docs/ml_handover_manan.md:24–25 uses prefer_not_to_say | Onboarding sends Prefer not to say | Token mismatch | Preserve source spelling by version |
| Draft hydration | docs/frontend_database_handover.md:25 includes skips | O:145 ignores skip array | State reason lost | Restore explicit reasons |
| Daily | docs/database_schema.md:97–103 and ML handover separate nullable symptoms and legacy fatigue | UI coalesces symptoms and omits legacy values | H02/H03 | Preserve null and omitted fields |
| Historical | docs/questionnaire.md:15 and frontend_database_handover.md:36 propose assessment | Generic kind exists, no published instrument | Scope pending | Keep unapproved |
| Deployment | docs/database_schema.md:3 and docs/pr6_review.md:26 describe earlier deployment | Local V2 definitions inspected only | Environment parity unknown | Verify migration identity separately |

Related planning sources include docs/architecture.md, development_roadmap.md, frontend_backend_integration_plan.md and learning_guide_and_viva.md. Database provenance sources include database_inspection_report.md, migration_review_guide.md and rls_test_results.md. Their historical statements do not supersede current code or prove deployment.

## 14. Test results

**Executed locally for this review.** frontend npm.cmd test returned 12 passed, zero failed in three files. F/App.test.tsx and F/pages/auth/AuthenticationExperience.test.tsx cover account and route behavior with mocks. F/services/healthAnalytics.test.ts checks pain gaps and recorded-day counts. None prove an onboarding or symptom editor round trip.

backend virtual environment Python -m pytest -q --tb=no returned 13 passed, zero failed, 56 warnings. Warnings included Starlette TestClient/httpx deprecation and pytest-asyncio event-loop policy deprecations. backend/tests/test_schemas.py:17–110 covers daily conversion, invalid inputs, age exclusivity, terms, goals and date ordering. backend/tests/test_api.py:295–432 simulates draft, replay, historical submission, owned reads, daily null then zero, [] and isolation using FakeInMemorySupabase. The second PUT checks pain and symptoms but does not assert preservation of other prior fields. test_security.py tests identity verification.

**Additional in-memory probes, separate from the 25 tests.** For each of QuestionnaireCreateRequest, OnboardingCompleteRequest and OnboardingDraftUpsertRequest, nine variants were evaluated. All three accepted overlap, an unknown answer ID, nested null, duplicate skipped IDs, an unregistered version, an array for cycle length and negative cycle length. All rejected an extra envelope property. Only draft accepted an empty answers object. A separate DailyLogUpsertRequest with pelvic_pain=0 serialized both omitted fatigue and period_started as null. These characterize current model behavior, not SQL execution.

**Not executed.** supabase/tests/rls_regression.sql:74,128–138,209–238 writes fixtures for drafts, missing pain, replay and history protection. backend/scripts/verify_live_supabase.py also writes. Both were excluded. No migrations, hosted tests or browser capture ran. Playwright Chromium was absent in the prior check. Historical compatibility, UI condition transitions, missing symptom round trips and update preservation remain unverified.

## 15. Identified issues

| ID | Severity | Evidence and consequence |
|---|---|---|
| H02 | High | Untouched and explicitly absent symptoms share []. Existing data cannot be safely reclassified. |
| H03 | High | Full model serialization can clear omitted daily fields. |
| H07 | High | All three input models accept contradictory IDs and unsupported nested shapes. |
| Q01 | High | M:137–149 hides cycle length after regularity changes. O:63,247–251 still sends or validates the hidden value. S/ReviewStep.tsx:144–149 omits both length and regularity. |
| Q02 | High | O:59–64,298–301 and V2:600–619,672–685 carry separate copies of cycle data without equality checks. The response history and cycle record can disagree. |
| Q03 | Medium | O:34–36,242–244 compares local noon to the current time. Today's date can fail before noon. Calendar parsing and server date boundaries differ. |
| Q04 | Medium | M:51,71,88,114 displays required asterisks while O:235–253 allows blanks. |
| Q05 | Medium | O:70,107 lists an unrendered family detail as skipped. H:59–65,93–98,128–133 offers selection without a separate clear action. |
| Q06 | Medium | S/GoalSelectionStep.tsx:63 and S/ConsentStep.tsx:98 promise later changes. F/App.tsx:124–145 has no patient settings or withdrawal screen. |
| Q07 | Medium | O:140–154,189–190 ignores prior draft versions and rewrites v1, risking silent key loss. Related to prior M05. |

## 16. Recommended fixes

First approve missing-state and update semantics. Then add regression fixtures, preserve daily nulls and omitted values, enforce answer validation across all write paths, reconcile hidden and duplicate cycle inputs, and protect older drafts. Verify owner isolation, transaction replay and consent lifecycle in a disposable environment before research use. See the [draft](questionnaire_v2_data_contract_draft.md) and [test plan](questionnaire_validation_test_plan.md).

## 17. Questions requiring mentor clarification

1. Which instrument and schema pairs are approved? Should PR #6's dotted names remain documentation aliases or become registered identifiers?
2. Which items are genuinely required? Should unrendered family detail be retired, and how should sensitive free text be limited?
3. Should a blank daily entry count? What explicit action represents none, skip, declined or unknown? How should ambiguous historical arrays be labelled?
4. Which cycle value is authoritative, and how should local dates, conditional length and repeated submissions be reconciled?
5. Should daily updates preserve omitted properties with explicit null clearing? Is daily_checkin in the generic API intended for any current client?
6. What rules apply to older drafts, legacy kinds and policy versions? Who approves consent eligibility, withdrawal handling and later historical content?

## 18. Final readiness assessment

Suitable for contract review and synthetic tests only. Existing tags and owner keys help traceability, but free-form IDs, nullable values with lost provenance, alternative daily representations, optional idempotency and ambiguous legacy versions prevent reliable research reuse. A granted, current and purpose-specific consent decision is a separate prerequisite. No feature list, historical questions, training or inference contract is approved here.
