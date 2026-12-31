# Questionnaire validation test plan · Proposed

Baseline **test-all-prs · c1b1a29**. Evidence is local source, SQL definitions and fictional model tests. Hosted schema and patient rows were not queried. V2 names the database migration. Current UI wire versions are both **v1**.

**Source key** — F = frontend/src, O = F/pages/onboarding/OnboardingFlow.tsx, S = F/components/onboarding/steps, D = F/pages/patient/Dashboard.tsx, C = F/services/apiClient.ts, B = backend/app, R = B/api/v1, V1 = supabase/migrations/20261215000100_endosense.sql, V2 = supabase/migrations/20261221000100_endosense_v2.sql. Routes below share /api/v1. Line anchors refer to this checkout.

## Scope, prerequisites and evidence

Use [the draft contract](questionnaire_v2_data_contract_draft.md) as the proposed acceptance reference and [the review](pr6_v2_questionnaire_review.md) for current behavior. These cases are planned, not completed tests. Characterization checks should document current behavior separately from acceptance checks for fixes.

**Executed locally for this review.** frontend npm.cmd test returned 12 passed, zero failed in three files. F/App.test.tsx and F/pages/auth/AuthenticationExperience.test.tsx cover account and route behavior with mocks. F/services/healthAnalytics.test.ts checks pain gaps and recorded-day counts. None prove an onboarding or symptom editor round trip.

backend virtual environment Python -m pytest -q --tb=no returned 13 passed, zero failed, 56 warnings. Warnings included Starlette TestClient/httpx deprecation and pytest-asyncio event-loop policy deprecations. backend/tests/test_schemas.py:17–110 covers daily conversion, invalid inputs, age exclusivity, terms, goals and date ordering. backend/tests/test_api.py:295–432 simulates draft, replay, historical submission, owned reads, daily null then zero, [] and isolation using FakeInMemorySupabase. The second PUT checks pain and symptoms but does not assert preservation of other prior fields. test_security.py tests identity verification.

**Additional in-memory probes, separate from the 25 tests.** For each of QuestionnaireCreateRequest, OnboardingCompleteRequest and OnboardingDraftUpsertRequest, nine variants were evaluated. All three accepted overlap, an unknown answer ID, nested null, duplicate skipped IDs, an unregistered version, an array for cycle length and negative cycle length. All rejected an extra envelope property. Only draft accepted an empty answers object. A separate DailyLogUpsertRequest with pelvic_pain=0 serialized both omitted fatigue and period_started as null. These characterize current model behavior, not SQL execution.

**Not executed.** supabase/tests/rls_regression.sql:74,128–138,209–238 writes fixtures for drafts, missing pain, replay and history protection. backend/scripts/verify_live_supabase.py also writes. Both were excluded. No migrations, hosted tests or browser capture ran. Playwright Chromium was absent in the prior check. Historical compatibility, UI condition transitions, missing symptom round trips and update preservation remain unverified.

## Environment and procedure

Use deterministic fictional fixtures A and B, isolated React mocks, local Pydantic models and FastAPI dependency overrides first. Freeze the local date and time where relevant. Use synthetic values only. Inspect type, key presence, nullability, IDs and counts in assertions rather than logging payloads. Do not persist credentials, screenshots of health content or raw tokens.

Persistence cases require a separately approved, disposable V2 test environment with fictional accounts. Never run the write suite on the shared project. No SQL execution is part of this document. Confirm fixture isolation before the run. For each persistence case compare request, parsed model, outgoing PostgREST body, stored row, owner GET and reopened UI. Record environment, revision, case ID, expected and observed result, sanitized failure category and pass/fail/blocked status.

## Acceptance matrix

P0 blocks release for privacy or loss of meaning. P1 covers contract consistency. P2 covers presentation and compatibility checks. Targets below are proposed unless described as current invariants.

| ID | Priority and layer | Fixture and action | Expected assertion |
|---|---|---|---|
| T01 | P0 UI/API | Start fresh. Enter only name, accept terms, choose goal, omit research and optional health. | No assumed flow, length or research event. Current transport marker sole answer when all optional blank. Check approved replacement separately. |
| T02 | P0 UI/API | Omit name, terms or goal one at a time on completion. Submit draft before these steps. | Completion blocked for each. Draft can be partial. Research decline never blocks ordinary use. |
| T03 | P1 UI/API | Supply age 9,10,120,121, DOB at lower bound, future DOB and age plus DOB. | Boundaries and exclusivity enforced. No conversion from age to invented DOB. |
| T04 | P1 UI/API | Height 89,90,240,241 and weight 24,25,250,251. Clear each. | Reject out-of-range values and allow absence. |
| T05 | P1 UI/API | Exercise menarche 6,7,25,26 and length 14,15,90,91, wrong types and fractions. | Check UI limits and matching proposed backend rules. Fraction policy must be approved. |
| T06 | P1 UI/API | Iterate every duration, stage, regularity and flow label, with an invalid sibling. | Round-trip exact current tokens. Duration stays categorical. Daily Medium maps to moderate. |
| T07 | P0 UI/API | Select Yes, No and supported decline options, then reload. | Preserve positive, negative and refusal separately from blank, null and boolean false. |
| T08 | P0 UI/API | Compare unvisited, explicit skip, hidden, not applicable and unanswered items on forward/back and resume. | Only an explicit skip creates a skip ID under the proposed rules. Do not fabricate historical reasons. |
| T09 | P0 UI/API | Set length while Yes, change regularity to No. Repeat with an invalid stale length. | No hidden submitted value or invisible validation block. Review includes all applicable values. |
| T10 | P1 UI/API | Enter condition or medication detail then switch parent away from Yes. Check unrendered family detail. | Inapplicable detail excluded. No automatic false skipped attribution. |
| T11 | P0 models/API | Parameterize overlap across draft, completion and generic create using cycle_regularity No plus the same skipped ID. | Current models accept. Target rejects before persistence with safe 422 field identifier. |
| T12 | P1 models/API | Unknown and repeated skipped IDs, unknown answer key, array for number, nested null, empty string and unexpected envelope property. | Reject invalid values per approved definitions. Extra envelope keys already forbidden. |
| T13 | P1 models/API | Omit generic kind or questionnaire_version. Test unsupported kind, empty version, 51 characters and unknown version pair. | Structural cases rejected. Unregistered combinations rejected under proposed registry. |
| T14 | P1 API | Send {}, non-object answers, all-skipped marker plus substantive key, and end before start or without start. | Empty draft object allowed. Invalid final objects, contradictory marker and invalid windows rejected. |
| T15 | P0 persistence | Send different last period dates or flows at top level and inside answers. | Detect conflict before writing. No partial profile, cycle, consent or questionnaire. |
| T16 | P0 UI/API/SQL | Create daily record with untouched symptoms, explicit none, then selected codes. Read and reopen after each. | SQL NULL, empty array and populated array remain distinct. Unknown is never coerced on hydration. |
| T17 | P0 UI/API/SQL | Compare no day, null pain, 0, 10 and 11. Compare bleeding null and None. | No day stays absent. Null pain is a gap, zero retained, 11 invalid. Only explicit None indicates no bleeding. |
| T18 | P0 API/SQL | Seed a fictional row with numeric fatigue and period_started=true. Edit pain only using the UI. | Same row ID and owner/date. Both unrepresented fields preserved. Inspect outgoing column presence. |
| T19 | P0 API/SQL | Repeat edit with an explicit null, omitted key, false, zero and empty array independently. | Clear only explicitly cleared fields. Preserve omitted fields and valid supplied values. |
| T20 | P1 API/SQL | Exercise all six symptom codes, duplicate labels, unsupported code and malformed element type. | Normalize and deduplicate accepted codes. Reject malformed values safely without 500 or input echo. |
| T21 | P0 SQL | Check missing owner, foreign keys, duplicate owner/date, invalid kind, non-object JSON, empty final answers and invalid period. | Verify defaults and constraints independently of API. Different owners can use the same local date. |
| T22 | P0 integration | Submit completion, repeat identical key/body, then change body under the same key. | Same receipt ID on replay. Conflict on changed content. Single logical set of side effects. |
| T23 | P0 integration | Force a controlled fixture failure during completion in a disposable harness. | Atomic rollback. Draft survives, no partial receipt or consent. |
| T24 | P0 integration | Read list and detail as A and B, then anonymous. Check ownership and immutable history under approved test roles. | Only own rows visible. Missing or unowned detail 404 via API. No ordinary update/delete of submissions. |
| T25 | P0 UI/integration | Delay checkpoints, reverse responses, reload after completion and switch fictional users. | Latest accepted revision wins. No restored stale draft, cross-account state or duplicate completion. |
| T26 | P1 compatibility | Load a legacy response, an unsupported draft version and an extra older key. | Original version and raw meaning preserved. No silent v1 rewrite. Do not infer historical kind from a default alone. |
| T27 | P1 compatibility | Compare old empty arrays and ambiguous skipped IDs with new explicit-state fixtures. | Ambiguous records stay unclassified. No automatic negative or retrospective consent. |
| T28 | P1 UI/API | Use today before noon, after noon, at midnight and across time zones. Compare tomorrow. | Consistent approved local-day rules and no accidental date shift. |
| T29 | P0 consent | Exercise no choice, decline, grant and later withdrawal separately from terms and report sharing. | Only current eligible affirmative permission counts. Tracking remains available independently. |
| T30 | P2 UI | Keyboard-test labels, required flags, review, clear controls, error links and resumed state across themes. | Visible and announced requirements match enforcement. No hidden stale answers. |
| T31 | P1 report | Reload daily summary after an edit, a blank row and a missing day. | Pain and bleeding remain distinct. Count blank rows only under an agreed policy. No implied questionnaire history in report. |

## Exit criteria

Resolve mentor decisions before making dependent cases mandatory. Require all P0 checks on an approved isolated stack, no unexplained loss on round trip, and explicit review of failures or deferrals. Record browser, backend and SQL outcomes separately. Re-run the complete matrix for each approved version change. No historical questions or ML features are defined here.
