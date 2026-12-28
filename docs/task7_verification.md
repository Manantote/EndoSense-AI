# Task 7 validation and consent verification

Base commit `f6d3126`. All fixtures were fictional. The [API contract](api_contract.md) describes current behavior.

## Evidence

| Check | Outcome | Environment |
|---|---|---|
| FastAPI tests | 39 passed, 56 warnings | Local pytest with simulated storage |
| Frontend tests | 31 passed | Local Vitest with one worker |
| Authentication and patient flows | 7 passed | Chrome with mocked Auth and API, including mobile keyboard withdrawal, cancellation, reload and continued tracking |
| Production build and lint | Passed | Local Vite and ESLint. The main bundle exceeds the Vite size warning threshold |
| Database regression and Task 7 scripts | Both passed | In-memory PostgreSQL via PGlite, disposable roles and an auth.uid() test substitute |
| Live read | Passed | A signed-in fictional dashboard displayed a current research choice and loaded symptom trends. An unauthenticated request to the consent status endpoint returned 401 |

No research export or experimental result write was performed. The live dashboard check above preceded migration.

## Review and deployment boundaries

- **C01** The [deployed SQL](../supabase/review/task7_patient_safeguards.sql) restricts the owner read policy. The isolated test exercised all combinations of three output types, four statuses and two demo settings, plus a scored descriptive record and another patient. Keep experimental writes disabled until review, deployment and hosted verification.
- **H06** Research withdrawal appends an event. Current eligibility requires a single most recent grant under policy v1. Future research jobs must consult current eligibility at use time. Existing exports and retention remain policy decisions.
- **H07** New basic onboarding v1 payloads are checked in FastAPI. The deployed SQL also checks draft, direct insert and completion paths. History stays readable. Legacy automatic skips retain ambiguous meaning. Explicit skip semantics require a separately approved revision. No historical assessment was introduced.
- **M04** Malformed inputs, unknown keys and raw database messages were tested for redaction. The API supplies a generated request ID.
- **M05** Browser calendar boundaries use the current UTC offset, with UTC as the API fallback. The completion wrapper scopes the PostgreSQL time zone to a recognized submitted zone or UTC during the V2 call. Unsupported drafts are preserved and blocked from resave.

## Isolated SQL reproduction

Use a fresh disposable database with the role and auth prerequisites listed in [the regression script](../supabase/tests/rls_regression.sql). Run the two original migrations in order, then the safeguards and calendar scripts in that order, then the regression script and [Task 7 safeguards](../supabase/tests/task7_safeguards.sql). The regression script seeds users and records. Never run it against a shared project. In PGlite omit the psql-only ON_ERROR_STOP directive and stop on any execution error.

The review candidate renames the existing completion routine, removes direct client access to the internal function and exposes a checked wrapper. It expects the original V2 signature. Review deployed grants, client compatibility, policy versions and the approved output allowlist before promotion. The original migrations remain unchanged.

## Hosted pre-deployment review

Read-only checks on EndoSense AI main (PostgreSQL 17.12) found the V2 baseline. The [catalog checks](../supabase/inspection/task7_preflight.sql) support repeat comparisons. Only aggregate counts were requested from application tables. No hosted migration, withdrawal or write test was run.

- All nine expected tables had RLS enabled. None granted anonymous SELECT, INSERT, UPDATE or DELETE in the checks. Authenticated column grants and non-internal trigger names matched the disposable V2 build.
- Column order differed. Per-table comparisons by name matched for types and nullability. Policy fingerprints differed. Hosted profiles and daily_logs use insert_own and update_own where the repository uses add_own and edit_own. Both implement owner checks including owner-only DELETE. A second comparison sorted by table, command, roles, mode and both policy expressions, excluding policy names. All 23 rules matched the fresh V2 baseline (71ace0e7f7824df0bf0972fe9af7ca27). No policy rename or permission change is needed. The candidate policy, trigger and helper names had zero conflicts.
- The 19-argument completion function matched argument names and types, JSONB return, definer mode and execute permissions. The hosted search path was empty. Raw source differed but a comparison ignoring whitespace and line comments matched. This is a diagnostic, not proof of identical behavior. No catalog dependents were found. External callers are outside this check.
- Screening reads had only the owner condition. The Task 7 research view and internal completion function were absent. Draft and screening counts were both zero at inspection time.
- Both SQL suites passed locally after applying the candidate to fresh V2 and again with simulated profile and log policy names. These runs did not reproduce every hosted setting.

## Rollback rehearsal

Run `node supabase/tests/task7_roundtrip.cjs` from the repository root with @electric-sql/pglite available to Node. This in-memory test passed migration, both SQL suites, [rollback](../supabase/review/task7_rollback.sql), reapplication and a second safeguards run. It compared preflight metadata, the original function definition and ACL after rollback and checked all nine tables against the fictional fixtures after each step. Both scripts limit lock waits to five seconds.

## Hosted deployment

Applied the approved [Task 7 SQL](../supabase/review/task7_patient_safeguards.sql) once via Supabase SQL Editor on EndoSense AI main. Do not replay it on this project. This was a manual deployment outside CLI migration tracking. No application records were written. The original V2 migrations remain unchanged.

Post-deployment catalog checks confirmed both validation triggers enabled and the restrictive screening policy present. Among anon, authenticated and service_role, only the last two could execute the wrapper, none could execute the internal routine, and only service_role could read the eligibility view. No included user had a latest withdrawal, decline or policy mismatch at inspection. A read-only authenticated-role check with no identity rejected an unsupported schema version and saw no profiles, logs, consents or screening rows. After deployment, a signed-in fictional account reached the dashboard and retained its session across reload. Symptom tracking and the withdrawal control loaded again. The estimate correctly showed insufficient history. After the reported account switch, the dashboard again loaded tracking and consent controls after refresh. Browser identities were not recorded or compared. A separate read-only hosted transaction simulated each of six profile identities under the authenticated role. Each could see its own profile and no foreign rows across all nine tables. Empty tables provide no positive isolation cases. This check did not exercise signed-in writes or change consent.

The deployed SQL accepts v1 policy versions and limits patient screening reads to recorded, non-demo descriptive or statistical summaries without scores. See the calendar and replay checks below. Do not enable research exports until eligibility filtering is verified. The rollback removes the additional protections and is intended only for the verified baseline after a successful deployment.


## Live withdrawal verification

With approval, the signed-in fictional account withdrew research permission through the dashboard. The status remained Withdrawn after reload. A read-only aggregate query found three accounts whose latest research decision was withdrawal and zero of those in current_research_participants. The daily check-in opened and closed without saving. This verifies continued access, not a new tracking write or removal from any earlier export.

## Calendar and replay checks

Applied [the calendar patch](../supabase/review/task7_calendar.sql) manually after the original safeguards. Do not reapply either script to main. Rolling back the safeguards also removes the patched wrapper.

- The API test fixes time to one second before, exactly at and one second after local New Year in UTC+14, UTC-12 and India. It rejects a future date, accepts it at midnight and confirms one submission on retry.
- The disposable database tested actual inserts, tomorrow rejection, replay, row counts and restoration of the caller's time zone across those zones and UTC. Rollback and reapplication passed.
- Hosted SQL first ran inside a rehearsal transaction with rollback, then again read-only after deployment. Using an existing fictional submission key and stored request hash exercised date validation and the replay branch for all four zones. Today replayed, tomorrow failed, and submission count stayed constant. This did not create a fresh hosted submission, simulate a network outage or wait for real midnight.
