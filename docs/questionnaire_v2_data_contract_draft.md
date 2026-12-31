# Questionnaire data contract for the V2 database · Draft for mentor review

> Historical snapshot before the patient experience changes. Use the [current contract](questionnaire_data_contract.md) for writes.

Baseline **test-all-prs · c1b1a29**. Evidence is local source, SQL definitions and fictional model tests. Hosted schema and patient rows were not queried. V2 names the database migration. Current UI wire versions are both **v1**.

**Source key** — F = frontend/src, O = F/pages/onboarding/OnboardingFlow.tsx, S = F/components/onboarding/steps, D = F/pages/patient/Dashboard.tsx, C = F/services/apiClient.ts, B = backend/app, R = B/api/v1, V1 = supabase/migrations/20261215000100_endosense.sql, V2 = supabase/migrations/20261221000100_endosense_v2.sql. Routes below share /api/v1. Line anchors refer to this checkout.

This companion to [PR #6](questionnaire_data_contract.md) documents the current patient workflow and proposes integrity rules. It does not publish a new questionnaire version, change historical records or authorize research. See the [evidence review](pr6_v2_questionnaire_review.md) and [validation plan](questionnaire_validation_test_plan.md).

## Part A · Confirmed repository implementation

### Scope and versions

Basic onboarding captures setup and optional history. Daily tracking records patient observations by local day. The API recognizes historical_assessment as a kind only. No question definitions for it are approved here.

V1:20–31 already required version text and nonempty object answers. V2:126–151 adds kind (default basic_onboarding), schema_version (default v1), periods, submitted_at, skipped IDs and an optional idempotency key. Lines 136–139 backfill schema_version from version and submitted_at from created_at. Existing version strings remain, but defaulting kind and copying a version do not prove the old instrument or original submission time. No deployed historical versions or record counts were inspected.

O:189–190,291–292 hardcodes v1 for questionnaire_version and schema_version. There is no version picker. Draft and completion models default both to v1. Generic create requires questionnaire_version and defaults schema_version to v1. R/questionnaires.py:19–33,47–58 maps questionnaire_version ↔ version. V2:583,600–619 stores the questionnaire version on the profile and both tags on each response. V2:160–167 limits ordinary patients to reading and inserting questionnaire rows. GET returns stored tags. No registry checks kind/version pairs or translates earlier answers. O:140–154 restores known values without inspecting either draft version, so a subsequent v1 checkpoint can discard unknown keys and relabel data. New strings fit the columns, but safe compatibility is unproven.

### Field dictionary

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

### Requests, responses and ownership

All paths use the authenticated caller. B/api/dependencies.py supplies identity and the PostgREST client. B/schemas/common.py:11–37 defines kinds, steps and controlled labels. B/schemas/questionnaire.py:14–48 and B/schemas/onboarding.py:21–128 forbid unknown request envelope properties but type answers as dict[str, Any] and skipped_question_ids as list[str] default []. Generic creation and completion require nonempty answers. Draft permits {}. No check prevents an ID from appearing in both sets. Top-level dates and flow may disagree with duplicated answer values.

| Method and path | Request | Response |
|---|---|---|
| GET /patient/onboarding | No body | exists, current_step, questionnaire_version, schema_version, answers, skipped_question_ids, goal_preference, updated_at. Absent row gives exists=false with defaults. |
| PUT /patient/onboarding | Required step from welcome, about, consent, basic, menstrual, health, goals, review. Optional versions, answers, skips and nullable goal. | Same draft shape. R/onboarding.py:58–96 separately updates profile step. |
| POST /patient/onboarding/complete | Required idempotency_key 8–128, display_name 1–80, goal_preference, answers, terms_privacy_accepted true. Optional age or DOB, height, weight, timezone 1–80, versions, skips, terms_policy_version and research_policy_version default v1, research_consent_decision, last_period_start_date and usual_flow. | 200 receipt with status, onboarding_status, onboarding_completed_at, goal_preference, questionnaire_id, initial_cycle_id nullable, idempotency_key and replayed. R/onboarding.py:99–139. |
| POST /questionnaires | Required kind, questionnaire_version and answers. Optional schema_version, period_start, period_end, skipped_question_ids, idempotency_key. | 201 full response with id, user_id, kind, questionnaire_version, schema_version, periods, answers, skips, idempotency_key, submitted_at and created_at. |
| GET /questionnaires and GET /questionnaires/{questionnaire_id} | Optional kind, limit 1–100 default 20 and offset ≥0 for list. UUID for detail. | Owner list newest created first or a single response. Missing or unowned detail gives 404. R/questionnaires.py:62–105. |
| GET /patient/daily-logs and PUT /patient/daily-logs/{log_date} | Optional from, to, limit 1–366 and offset for GET. PUT body contains nullable daily fields. | List or one row with id, log_date, daily columns, created_at and updated_at. No questionnaire version. |

### Persistence

V1:20–31 and V2:126–167 define public.questionnaires. id is a generated UUID PK. user_id is a required UUID default auth.uid() referencing auth.users(id) on delete cascade. created_at and submitted_at are required timestamptz default now(). kind permits basic_onboarding, daily_checkin or historical_assessment. version and schema_version are required text of length 1–50. period_start and period_end are nullable dates. End requires start and cannot precede it. answers is required nonempty JSONB object. skipped_question_ids is required text[] default empty. idempotency_key is optional text of length 1–128 with a partial unique index per user for non-null keys. No per-item JSON type, skip uniqueness, disjointness or approved-version constraint exists.

V2:260–310 defines one onboarding_drafts row per auth user UUID with owner RLS, current_step text default consent, two version strings, answers object default {}, skipped IDs default empty, optional goal and timestamps. V2:409–432 defines onboarding_submissions with questionnaire FK, per-user key, request hash and stored response. V2:446–735 complete_onboarding resolves auth.uid(), verifies core values, locks by owner and key, replays matching requests, upserts profile, inserts basic_onboarding and consent events, optionally records a cycle when a date exists, clears the draft and writes a receipt. A different key can create another record. The direct generic insert does not perform these side effects. Owner grants and RLS do not validate answer meaning.

Daily rows have a generated UUID, auth.users owner FK, unique (user_id, log_date), created_at and updated_at. The API normalizes display labels before storage. Omitted data in a PUT can become explicit nulls. Daily rows are not linked to a questionnaire response by ID.

### Response states

Only the last column below is a recommendation. Otherwise the table records existing behavior.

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

### Fictional examples for the current request models

These are structurally valid request examples, not executed transactions. They omit authentication material. The first example is a minimal server draft, not a complete UI-generated snapshot.

**PUT /patient/onboarding**

```json
{"step":"basic","questionnaire_version":"v1","schema_version":"v1","answers":{"draft_display_name":"Example","draft_terms_privacy_accepted":true},"skipped_question_ids":[],"goal_preference":null}
```

**POST /patient/onboarding/complete** with explicit negative and blank optional fields. The mixed skip list illustrates current behavior, including hidden items.

```json
{
  "idempotency_key":"fictional-completion-001",
  "display_name":"Example",
  "goal_preference":"tracking",
  "terms_privacy_accepted":true,
  "terms_policy_version":"v1",
  "research_consent_decision":null,
  "research_policy_version":"v1",
  "questionnaire_version":"v1",
  "schema_version":"v1",
  "answers":{"cycle_regularity":"No","taking_medications":"No"},
  "skipped_question_ids":[
    "menarche_age_years","last_period_start_date","usual_period_duration_category",
    "usual_cycle_length_days","usual_flow","has_diagnosed_condition",
    "diagnosed_conditions_detail","medications_detail","family_history_reproductive",
    "family_history_detail","reproductive_stage"
  ]
}
```

**POST /questionnaires** illustrates the separate generic endpoint. It does not complete setup.

```json
{"kind":"basic_onboarding","questionnaire_version":"v1","schema_version":"v1","answers":{"cycle_regularity":"Sometimes","usual_cycle_length_days":31},"skipped_question_ids":[]}
```

**PUT /patient/daily-logs/2026-01-12** illustrates an API create with explicit zero, unknown symptoms and categorical fatigue. Do not reuse as a safe partial update.

```json
{"pelvic_pain":0,"bleeding":"None","symptoms":null,"fatigue_level":"Mild","daily_impact":null,"medication_taken":"No"}
```

### Currently invalid examples

The generic model rejects an empty final object and reversed date bounds respectively. Validation failures normally return HTTP 422.

```json
{"kind":"basic_onboarding","questionnaire_version":"v1","answers":{}}
```
```json
{"kind":"basic_onboarding","questionnaire_version":"v1","period_start":"2026-01-12","period_end":"2026-01-10","answers":{"cycle_regularity":"No"}}
```

B/main.py:63–98 and B/services/supabase_client.py:18–52 distinguish API errors, field validation, database conflicts and unexpected failures. The error envelope carries error.code, message and request_id. Database constraints can return 400 where request validation would return 422. Duplicate keys can produce 409. Only the completion ledger implements matching-request replay.

## Part B · Proposed corrections pending approval

### Rules for new writes

1. Resolve kind, questionnaire_version and schema_version together against reviewed definitions. Reject unknown tuples on final writes. Preserve old records and return their original tags. Quarantine incompatible drafts from automatic resave. Never infer a clinical version from the migration filename.
2. Validate keys, per-item types, units and UI choices from the dictionary. Treat draft-only keys separately. Preserve the exact labels emitted by existing versions. Do not reinterpret No as a missing value. Require canonical calendar dates in the agreed time zone. Agree integer and free-text limits before enforcing new restrictions.
3. A supplied answer must be meaningful for its registered type. Skipped IDs must be unique, known, applicable and disjoint from answers. Reserve explicit skips for user actions. Unanswered items have neither an answer nor an explicit skip. Derive inapplicability from the versioned condition when possible. If presentation history is unknown, keep that uncertainty. Never retrospectively infer why an old answer is absent.
4. Show and validate only applicable details. Suppress stale length when regularity no longer qualifies. Reject conflicting duplicate cycle values or choose a single source after review. Include all submitted values in review. Decide whether to remove the unrendered family detail. Do not invent a prompt.
5. Preserve existing all-blank marker compatibility until a reviewed representation can satisfy the nonempty-object constraint. Exclude the marker from response counts. A marker alongside substantive answers is contradictory.
6. For daily creation, omitted observations remain unknown. For edits, preserve omitted columns, allow deliberate null clearing, keep 0 distinct and require an explicit none action for []. Never convert numeric fatigue into the categorical field. Agree a partial-update contract before changing PUT semantics. Avoid concurrent lost updates.
7. Validate all write paths, including direct authenticated database operations where applicable. Scope ownership to verified identity. Preserve history, document duplicate and replay semantics, and reconcile uncertain responses before resubmission. No implied research permission from terms, goals or draft selections.
8. Return safe machine-readable errors and field IDs without submitted text, credentials or raw database messages. Proposed categories include unsupported version, unknown ID, contradictory state, invalid value and stale revision. Use 422 for invalid content, 401 for missing identity, 403 for forbidden operations, 404 for unavailable owned detail and 409 for write conflicts. Keep existing clients compatible during any transition.

### Currently accepted by models, proposed invalid

These examples isolate H07 and an unregistered version. No SQL acceptance is asserted.

```json
{"kind":"basic_onboarding","questionnaire_version":"v1","answers":{"cycle_regularity":"No"},"skipped_question_ids":["cycle_regularity"]}
```
```json
{"kind":"basic_onboarding","questionnaire_version":"unregistered","answers":{"cycle_regularity":"Yes"}}
```

### Open decisions and limitations

1. Which instrument and schema pairs are approved? Should PR #6's dotted names remain documentation aliases or become registered identifiers?
2. Which items are genuinely required? Should unrendered family detail be retired, and how should sensitive free text be limited?
3. Should a blank daily entry count? What explicit action represents none, skip, declined or unknown? How should ambiguous historical arrays be labelled?
4. Which cycle value is authoritative, and how should local dates, conditional length and repeated submissions be reconciled?
5. Should daily updates preserve omitted properties with explicit null clearing? Is daily_checkin in the generic API intended for any current client?
6. What rules apply to older drafts, legacy kinds and policy versions? Who approves consent eligibility, withdrawal handling and later historical content?

Approval should cover data minimization, version ownership and the treatment of unclassifiable legacy responses. No medical questions, feature schema or inference rules are introduced.
