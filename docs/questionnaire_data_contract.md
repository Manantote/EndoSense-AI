# Questionnaire audit and proposed data contract

**Status:** DRAFT — pending frontend, backend, ML, and clinical review. This audit documents the current frontend; mappings are proposals, not an approved schema. No application code or migration is changed.

## Boundaries

Keep three instruments distinct:

1. **Basic onboarding**: identity-adjacent profile fields, menstrual history, optional health context, and goal preference. The current seven-step flow combines these with welcome, explanation, review and completion screens.
2. **Daily symptom check-in**: a separate per-local-date record; not currently implemented by onboarding. Existing `health.ts` dashboard types suggest bleeding, pain, symptoms, fatigue, impact and medication, but are presentation/prototype types, not an approved questionnaire.
3. **Detailed historical assessment**: a separate optional, versioned questionnaire. The current onboarding does not implement one. Do not treat these basic-history answers as a validated assessment or research classifier input.

`questionnaires.answers` JSONB is the only proposed general answer store in docs. `profiles` has `display_name`, `date_of_birth` or age-band decision, onboarding checkpoint and `goal_preferences`. Exact stable question IDs and API version labels are not defined. Keys below are proposed and need backend agreement. Missing means omitted or explicit null with a separate skipped/unanswered state; never convert missing to a default.

## Existing basic-onboarding field inventory and proposed mapping

| Question ID (proposed) | Patient-facing question / screen | Frontend field | Table | Column / JSON key (proposed) | Data type; allowed values / units | Current requiredness | Current default | Missing representation | Research compatibility |
|---|---|---|---|---|---|---|---|---|---|
| profile.display_name | Name / Basic information | `fullName` | `profiles` | `display_name` | string | Required by frontend validation | empty string | null/omitted if policy makes optional | Unknown; identity field, not research feature |
| profile.age_or_dob | Age or Date of Birth / Basic information | `ageOrDob` | `profiles` | `date_of_birth` or approved age-band column; do not persist ambiguous free text | Current text input; age integer or ISO date requires decision | Required by frontend validation | empty string | null/omitted; unanswered state | Unknown; age definition/population compatibility not established |
| profile.height_cm | Height (cm) / Basic information | `heightCm` | `profiles` or versioned questionnaire | `height_cm` or `answers.height_cm` | numeric, cm; UI min 90 max 240 | Required by frontend validation | empty string | null/omitted | Unknown; dataset/unit/time compatibility required |
| profile.weight_kg | Weight (kg) / Basic information | `weightKg` | `profiles` or versioned questionnaire | `weight_kg` or `answers.weight_kg` | numeric, kg; UI min 25 max 250 | Required by frontend validation | empty string | null/omitted | Unknown; dataset/unit/time compatibility required |
| menstrual.menarche_age | Age at first period / Menstrual history | `firstPeriodAge` | `questionnaires` | `answers.menarche_age_years` | integer years; UI min 7 max 25 | Required by frontend validation | empty string | null plus skipped/unanswered state | Unknown; definition and age range need dataset review |
| menstrual.last_period_start | When did your last period start? / Menstrual history | `lastPeriodDate` | `questionnaires` or `menstrual_cycles` | `answers.last_period_start_date` or reported cycle `start_date` | ISO local date | Required by frontend validation | empty string | null/omitted, never inferred | Potentially compatible only with same event/date definition |
| menstrual.usual_duration | How long does your period last? / Menstrual history | `periodDurationDays` | `questionnaires` | `answers.usual_period_duration_category` | category: `1-2 days`, `3-4 days`, `5 days`, `6-7 days`, `8+ days` | Required by frontend validation | empty string | null + skipped state | Unknown; category conversion to numeric loses information and requires review |
| menstrual.regularity | Are your periods regular? / Menstrual history | `periodsRegular` | `questionnaires` | `answers.cycle_regularity` | enum `Yes`, `No`, `Sometimes` (labels imply regular/irregular/varies) | Required by frontend validation | empty string | null + skipped state | Unknown; wording/coding must match dataset definition |
| menstrual.usual_cycle_length | Usual cycle length (days), conditional on Yes/Sometimes / Menstrual history | `cycleLengthDays` | `questionnaires` | `answers.usual_cycle_length_days` | integer days; UI min 15 max 90 | Optional conditional | **28** | null/omitted if unanswered; remove assumed 28 | Unknown until definition/reference period and dataset review |
| menstrual.usual_flow | How would you describe your flow? / Menstrual history | `flowLevel` | `questionnaires` | `answers.usual_flow` | enum `Light`, `Moderate`, `Heavy` | Optional in validation | **Moderate** | null + skipped state; remove assumed Moderate | Unknown; not equivalent by name alone to daily bleeding categories |
| health.diagnosed_conditions | Have you been diagnosed with PCOS, endometriosis, thyroid disorders, or another condition? / Health questions | `diagnosedConditions` | `questionnaires` | `answers.has_diagnosed_condition` | enum `Yes`, `No`, `Prefer not to say` | Not enforced by flow | empty string | null plus explicit declined/skipped distinction | Not approved; diagnosis source/definition and target labels require clinical and research review |
| health.diagnosed_conditions_detail | Specify condition(s) / Health questions, conditional Yes | `diagnosedConditionsDetail` | `questionnaires` | `answers.diagnosed_conditions_detail` | optional free text | Optional | empty string | null/omitted; sensitive free text minimization review | Incompatible/unmapped until clinically coded and dataset verified |
| health.current_medications | Are you currently taking any medications? / Health questions | `takingMedications` | `questionnaires` | `answers.taking_medications` | enum `Yes`, `No` | Not enforced by flow | empty string | null + skipped state | Unknown; not compatible without specific medication definition |
| health.medication_detail | List medications or supplements / Health questions, conditional Yes | `takingMedicationsDetail` | `questionnaires` | `answers.medications_detail` | optional free text | Optional | empty string | null/omitted; sensitive free text minimization review | Incompatible/unmapped; do not infer from text |
| health.family_history | Family history of reproductive conditions? / Health questions | `familyHistory` | `questionnaires` | `answers.family_history_reproductive_conditions` | enum `Yes`, `No`, `Prefer not to say` | Not enforced by flow | empty string | null plus declined/skipped distinction | Unknown; family relation/condition/time window undefined |
| health.reproductive_stage | Current reproductive stage / Health questions | `reproductiveStage` | `questionnaires` | `answers.reproductive_stage` | enum `Regular menstruating`, `Trying to conceive`, `Pregnant`, `Postpartum`, `Perimenopause / Menopause`, `Prefer not to say` | Explicitly optional | empty string | null + skipped state | Unknown; categories require clinical and research review |
| profile.goal_preferences | No current question/screen | Not present | `profiles` | `goal_preferences` | Proposed enum array: `health_tracking`, `historical_assessment`, `both` | Missing from current flow | absent | absent until collected | Preference/routing only; not a research feature |

Welcome, About, Review and Complete are navigation/presentation screens, not questionnaire response fields. Review displays current answers; Complete is currently entered after a simulated submit and must not be interpreted as persistence evidence.

## Separate daily check-in inventory (not current onboarding)

The dashboard `Entry` type has `date: string`, `bleeding: Bleeding | null` (`None`, `Spotting`, `Light`, `Medium`, `Heavy`), `pain: number | null` (no bound encoded here), `symptoms: string[]` (no controlled vocabulary encoded), `fatigue: Fatigue | null` (`None`, `Mild`, `Moderate`, `Severe`), `impact: string | null` (free text/unspecified), and `medication: Medication | null` (`Yes`, `No`, `Prefer not to answer`). These are dashboard data shapes, not necessarily patient-facing questions. Proposed storage is `daily_logs` keyed by authenticated user and local `log_date`, with nullable answers. Do not claim research compatibility without item definition, unit, period and dataset mapping. Bleeding options notably differ from onboarding `flowLevel` and need definition review.

## Detailed historical assessment (not current onboarding)

No implementation or fields found in the inspected onboarding type/steps. API docs propose `POST /api/v1/questionnaires` kind `historical_assessment`; questionnaire docs call for timing, impact and prior evaluation but supply no stable question list. Do not map basic onboarding fields into this instrument by assumption. Clinical owner must approve wording, recall period, answer scale, skip semantics, schema version and patient-facing descriptive output before implementation.

## Audit findings and required decisions

- **Remove unsafe defaults:** cycle length defaults to 28 days and flow to Moderate. Both must start unanswered/null; no health normality inferred.
- **Requiredness conflict:** Basic name, age/DOB, height and weight are all blocking in `validateBasic`; menstrual menarche age, last-period date, duration and regularity block `validateMenstrual`. This conflicts with documented optional/skippable questions. Product/clinical team must specify the minimum required fields and whether name comes from Auth metadata.
- **Ambiguous age/DOB:** free text mixes incompatible values and format; choose age band vs DOB, privacy need, precision, validation and retention. Do not store raw string in `date_of_birth`.
- **Unnecessary/minimization review:** height/weight may not be needed for tracking goals; diagnosed-condition details and medication/supplement free text are highly sensitive. Clinical/privacy owners must justify collection, requiredness, retention and whether coded options replace text.
- **Missing goals:** add decision for the three documented goals, stable enum values, default/no-choice behavior, mutability, and whether “both” is stored as two preferences or one enum. No UI field exists now.
- **Skip vs decline:** distinguish no answer, unknown, and “Prefer not to say”. Agree representation (e.g. omitted/null plus `skipped_question_ids` or per-answer status); do not conflate empty string or `Prefer not to say` with null.
- **Types and validation:** current text inputs hold numeric quantities as strings; duration is a category string; date is string; database proposal sometimes uses numeric/date. Agree canonical wire types, bounds, units, timezone/local-date semantics and conversion rules.
- **Schema/API versioning:** settle stable question IDs, `questionnaire_version`, `schema_version`, kinds (`basic_onboarding`, `daily_checkin`, `historical_assessment`), partial checkpoint payload, idempotency, immutable submission response, and conflict/resume behavior.
- **Storage and consent:** current storage service persists health answers in sessionStorage and completion in localStorage and simulates a save. Replace before real collection. Decide exact consent copy/version and separate application terms, optional research consent and sharing consent; current onboarding has no consent field.
- **Authorization/ownership:** API must derive patient identity from validated Supabase bearer token; never accept client-selected `user_id` as authority. Backend must define 401/403/validation/error and checkpoint/profile response contracts.
- **Research compatibility:** every status above is unknown or not approved. Backend/research owner must provide verified dataset/version and field-level compatible definitions, units, reference periods, population, missingness and label provenance. Similar wording alone is not compatibility.

## Backend teammate decisions before implementation

1. Confirm `profiles` columns for name, age/DOB policy, measurements, goals and checkpoint; identify fields excluded from profile.
2. Confirm questionnaire table/API ownership and exact JSON envelope, stable keys, types, versions, skipped-state encoding, partial save semantics and immutable submit response.
3. Confirm endpoint paths/payloads/responses/error envelope for profile load, checkpoint save, consent read/write and final submission. Docs are proposed only; endpoints are not implemented.
4. Define goal enum and completed/incomplete routing fields; confirm whether onboarding completion is a profile status, questionnaire submission, or both.
5. Define database nullability/check constraints, JSON validation, local date/timezone rules, privacy/cache/retention policy, and RLS/API authorization tests.
6. Supply approved migration/schema version and confirm deployed schema separately; this draft does not authorize a migration.
7. Clinical review of question necessity, patient wording, optionality, category definitions, recall periods, sensitive free text and any descriptive assessment.
8. Research owner review of every proposed feature mapping and compatible dataset/version; until then all remain not established.
