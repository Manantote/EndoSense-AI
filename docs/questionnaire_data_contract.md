# EndoSense patient questionnaire contract

**Engineering decisions for the patient experience branch** · Base `origin/main` at `d9c23d8`. This document revises the [PR #6 proposal at 8af40a4](https://github.com/Manantote/EndoSense-AI/blob/8af40a4/docs/questionnaire_data_contract.md). It describes the integrated client behavior below. The [questionnaire review](pr6_v2_questionnaire_review.md) records the original gaps.

Use the [baseline field dictionary and API examples](questionnaire_v2_data_contract_draft.md) for the pre-integration implementation. The decisions here resolve technical alternatives in that draft. Earlier examples showing automatic skips describe existing clients only. See the [validation plan](questionnaire_validation_test_plan.md) for acceptance cases.

## Scope and source of truth

| Workflow | Authoritative record | Write boundary |
|---|---|---|
| Resume setup | One owner-specific onboarding_drafts snapshot | PUT /api/v1/patient/onboarding |
| Finish setup | Profile, immutable basic_onboarding response, consent events and optional cycle | POST /api/v1/patient/onboarding/complete through complete_onboarding |
| Daily tracking | One daily_logs row per authenticated owner and local date | PUT /api/v1/patient/daily-logs/{log_date} |
| Historical assessment | No approved instrument yet | Do not collect historical answers until the team publishes a definition |

Use the authenticated identity throughout. Do not accept caller-selected ownership. Keep drafts separate from completed history. A draft consent choice has no effect on research eligibility. Do not duplicate daily tracking into generic daily_checkin responses.

## Mapping from PR #6

Use existing JSON keys for answer and skip IDs. Dotted identifiers below are documentation aliases only. The database V2 migration does not change the currently emitted questionnaire_version and schema_version, both `v1`.

| PR #6 alias | Current destination | Decision |
|---|---|---|
| profile.display_name | profiles.display_name | Required nonblank name for completion |
| profile.age_or_dob | profiles.age_years or date_of_birth | Optional, at most one. Never calculate a birth date from age |
| profile.height_cm | profiles.height_cm | Optional cm |
| profile.weight_kg | profiles.weight_kg | Optional kg |
| menstrual.menarche_age | menarche_age_years | Optional number in years |
| menstrual.last_period_start | last_period_start_date | Optional local calendar date |
| menstrual.usual_duration | usual_period_duration_category | Preserve the exact category string |
| menstrual.regularity | cycle_regularity | Yes, No or Sometimes |
| menstrual.usual_cycle_length | usual_cycle_length_days | Only applicable for Yes or Sometimes |
| menstrual.usual_flow | usual_flow | light, moderate or heavy |
| health.diagnosed_conditions | has_diagnosed_condition | Yes, No or Prefer not to say |
| health.diagnosed_conditions_detail | diagnosed_conditions_detail | Optional trimmed text only for Yes |
| health.current_medications | taking_medications | Yes or No |
| health.medication_detail | medications_detail | Optional trimmed text only for Yes |
| health.family_history | family_history_reproductive | Yes, No or Prefer not to say |
| health.reproductive_stage | reproductive_stage | Preserve the existing six UI choices |
| profile.goal_preferences | profiles.goal_preference | Required scalar tracking, assessment or both |

The twelve menstrual and health destinations above are members of answers. Keep the thirteenth mapped key, family_history_detail, readable for legacy data but out of new active collection and coverage calculations. Do not silently discard it when opening older drafts. Keep the six draft-only profile and consent keys listed in the dictionary out of final answers.

Completion also requires affirmative terms_privacy_accepted and an idempotency key. Research is optional. Preserve current optionality for all health fields. Never supply default health values. Compare last_period_start_date and usual_flow against their top-level copies after normalization. Reject conflicts. Derive a cycle only when an explicit date is available. Treat calendar dates without comparing a noon timestamp to the current clock.

## Response states for new clients

| Patient action | Questionnaire representation | Daily representation |
|---|---|---|
| No response yet | Key absent, no skip ID | Unknown on creation, unchanged on edit |
| Explicit skip | Key absent, one applicable ID in skipped_question_ids | Nullable value cleared to null. Daily storage cannot distinguish the reason |
| Hidden by a parent condition | No value and no skip ID. Derive applicability from the parent | No conditional controls currently |
| Explicit negative | Preserve the registered No string | Preserve 0 pain, none bleeding or no medication |
| Explicitly no other symptoms | No equivalent onboarding question | Empty symptoms array only after affirmative selection |
| Declines to answer | Preserve the supported decline label | Use prefer_not_to_answer where supported |

Do not submit an untouched new daily form as a check-in. An explicitly recorded zero or empty symptom list is an observation. Preserve existing blank rows and count them only as saved entries, never as symptom-free days. For an edit, send changed fields only. Omission preserves the stored value, explicit null clears it. Preserve legacy numeric fatigue and period_started independently of fatigue_level. Reads must keep null distinct from [].

For an all-blank completion retain onboarding_skipped_all_optional=true as the sole technical marker required by the nonempty JSON constraint. It makes no assertion about why items are absent. Allow an empty draft. Do not count the marker as a response.

## Validation, compatibility and release sequence

1. Register basic_onboarding with questionnaire_version=v1 and schema_version=v1 as the current implemented pair. Keep historical_assessment and daily_checkin as recognized storage kinds. Inventory existing generic callers before enforcing restrictions. Do not assume those kinds use the onboarding dictionary.
2. Validate known active IDs, types, existing ranges and choices, unique skip IDs, disjoint answer and skip sets, applicable children and permitted metadata. Enforce matching invariants in FastAPI and database write paths including direct inserts and RPC. Review schema changes separately.
3. Keep current readers compatible. Existing v1 data may include automatic skips, ambiguous arrays or unrendered detail. Do not reinterpret or backfill those values. Preserve original versions on history reads. Block incompatible draft resaves with an actionable message.
4. V1 permits omitted keys and skip IDs. The current client omits blank draft values and only sends applicable skip IDs when the patient checks the final review option. This choice resets when leaving review. Existing clients could populate skips automatically. A stored v1 skip ID alone cannot prove deliberate intent. Require a separately approved revision before treating intent as reliable downstream. Do not backfill old rows. Older daily empty arrays likewise lack reliable provenance.
5. Reject invalid requests before writes with safe field IDs and 422 responses. Return 409 for conflicting reuse of a completion key. Reuse the original receipt for identical retries. Never echo free text, credentials or raw database errors.
6. Test T01–T31 against the appropriate layer. Include the original legacy shapes as read fixtures. Record failures separately from tests that cannot run.

## Consent and pending team decisions

Require a current affirmative research event for the applicable policy before any research use. Missing, declined, withdrawn or indeterminate permission excludes future use. Record withdrawal as a new event. Keep ordinary tracking and clinician sharing independent. Do not expose experimental results to patients.

Clinical and project owners still decide whether to collect family detail, free-text limits and retention, historical content, new schema revision and rollout, and handling of previously exported data after withdrawal. No model features or predictions are defined here.
