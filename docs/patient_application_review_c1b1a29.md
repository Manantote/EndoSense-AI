# EndoSense AI | Patient application review

**Review baseline** · test-all-prs at c1b1a29, working tree inspected on 27 December 2026. The frontend lockfile was already modified and a root package-lock.json was untracked. Test results reflect the installed environment. No installation, migration, record change, source edit, commit or deployment was performed for this review.

## 1. Executive summary

**Continue fictional-data integration work. Hold real patient use and ML ingestion.** The application has a working local test foundation and a coherent path from Supabase identity through FastAPI to patient-owned PostgreSQL data. The strongest evidence covers local logic. A successful session reaching a deployed V2 database has not been demonstrated.

The most consequential current problems are ambiguous symptom absence, possible loss of fields on update, unreliable draft recovery and inaccessible sign-out. Research withdrawal lacks a patient control. The SQL definition permits owner reads of experimental output. No evidence of a live disclosure or of stored predictions was obtained. The historical instrument, assessment history and ML pipeline remain future work.

**Evidence terms** · Tested means executed locally in this review. Inspected means inferred from tracked definitions, with no assurance of deployment. Prior observations are explicitly identified. Paths are repository relative. F = frontend/src, B = backend/app, R = backend/app/api/v1, V1 = supabase/migrations/20261215000100_endosense.sql, V2 = supabase/migrations/20261221000100_endosense_v2.sql. Line numbers refer to this checkout.

## 2. Existing technology stack

- frontend/package.json declares Node ≥22, React 19, TypeScript, Vite, React Router 7, Supabase JS 2, Tailwind CSS, Radix, shadcn/Kokonut components, Lucide, Recharts, date-fns, Motion and GSAP. Vitest, Testing Library, ESLint and Playwright cover distinct checks.
- backend/requirements.txt declares FastAPI, Uvicorn, Pydantic 2 and settings, HTTPX, PyJWT with crypto support, pytest and pytest-asyncio. No ORM is involved in the active request path.
- Supabase Auth supplies identity. PostgREST exposes PostgreSQL tables and the completion function. SQL grants and row-level security (RLS) govern access. No active model runtime was found.

## 3. Project folder structure and file responsibilities

| Path | Responsibility |
|---|---|
| README.md, AGENTS.md, .gitignore, .env.example | Orientation, project rules, exclusions and example settings. The root environment template is insufficient for the active clients. |
| frontend/index.html, F/main.tsx, F/App.tsx | Browser entry, React mount, providers, routes and account-status gates. |
| frontend/vite.config.ts, tsconfig*.json, components.json, eslint.config.js, playwright.config.ts | Build and test configuration, TypeScript boundaries, component registry, linting and browser harness. |
| F/providers/{AuthProvider,ThemeProvider}.tsx and corresponding context files | Session events, initialization, logout, theme preference and OS theme listener. |
| F/pages/auth/{AuthenticationExperience,AuthCallback,PasswordReset}.tsx, F/components/auth/ProtectedRoute.tsx | Account forms, verification return, recovery and session guard. |
| F/pages/onboarding/OnboardingFlow.tsx, F/components/onboarding/OnboardingLayout.tsx, steps/*.tsx | State, conversion, validation, checkpoint orchestration, progress, individual screens and review. |
| F/pages/patient/Dashboard.tsx, F/components/navigation/Navigation.tsx, F/components/dashboard/{CheckInDialog,ReportDialog}.tsx | Data loading, chart and cycle presentation, anchors, daily input and summary. |
| F/services/{supabase,apiClient,healthAnalytics,onboardingStorage}.ts | Auth client configuration, HTTP adapter and DTO conversion, descriptive calculations, unused legacy storage helpers respectively. |
| F/types/{health,onboarding}.ts, F/data/mockHealthData.ts | View types, initial state, fictional fixtures, symptom labels and date utility. |
| F/index.css, F/components/ui, F/components/kokonutui, F/lib/utils.ts, F/assets, frontend/public | Glass surfaces, themes, shared controls, cards, sliders, drawer, tabs, class utilities and static assets. Availability does not imply active use. |
| B/main.py, B/core/{config,security,errors}.py, B/api/dependencies.py | App factory and router registration, settings, JWT checks, error formatting and request-scoped dependencies. |
| R/*.py, B/schemas/*.py, B/services/supabase_client.py | Route groups listed in §8, input/output models, common enum normalization and PostgREST transport. B/models, routers, security and utils contain placeholders. |
| backend/tests, backend/scripts/verify_live_supabase.py, backend/postman_collection.json | Local tests, write-capable two-account verification and manual API collection. |
| supabase/migrations, supabase/inspection/schema_audit.sql, supabase/tests/rls_regression.sql | Ordered SQL definitions, inspection queries and disposable database tests. backend/migrations is not the active SQL source. |
| endosense-db/ | Separate development handover, test.mjs and examples/check.mjs, endosense.mjs and browser-check.sql. These are not the React runtime. |
| docs/ | architecture, patient_workflow, development_roadmap and privacy_design describe targets. api_contract, database_schema, frontend_database_handover, frontend_backend_integration_plan and local_development_setup describe interfaces and setup. Compare database_compatibility_audit, database_inspection_report, migration_review_guide and rls_test_results with actual SQL. questionnaire, questionnaire_data_contract, pr6_review and ml_handover_manan inform pending decisions. frontend_design_system and authentication_motion_design guide UI. learning_guide_and_viva is explanatory. |
| ml/, research/, datasets/, tests/, F/pages/{doctor,research}, F/hooks, F/layouts | Mostly scaffolding, dataset guidance and placeholders. Active tests live under frontend and backend plus the SQL suite. |

## 4. Current system architecture

```text
Browser → ThemeProvider → AuthProvider → BrowserRouter → route gates
                              ↕ Supabase Auth
Patient page → apiClient → FastAPI dependencies → Pydantic + route
                      ↖ JSON / error envelope       ↓ caller JWT
                                   PostgREST → RLS tables / completion RPC
```

F/services/supabase.ts:3–41 reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. F/services/apiClient.ts:4,31–78 uses VITE_API_BASE_URL or http://127.0.0.1:8000/api/v1, obtains the SDK session, sets a bearer header and refreshes once on 401. It parses typed errors. TypeScript response types alone do not validate runtime JSON.

B/core/config.py:10–59 reads the backend working directory's .env or environment. Relevant settings include APP_NAME, APP_ENV, DEBUG, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_JWT_VERIFY_MODE, SUPABASE_JWT_AUDIENCE, SUPABASE_JWT_ISSUER, SUPABASE_JWKS_URL, server-only SUPABASE_JWT_SECRET for HS256, JWKS_CACHE_TTL_SECONDS, HTTP_TIMEOUT_SECONDS and CORS_ALLOWED_ORIGINS. Defaults include JWKS, authenticated audience, 300-second cache, 10-second HTTP timeout and loopback origins on 5173/5174. The earlier local launch passed settings in memory. No backend .env was present. Do not assume a fresh shell reproduces that launch.

## 5. Frontend implementation review

**Account flow.** AuthenticationExperience.tsx:157–215 validates required fields and matching passwords, locks submission, calls the SDK and waits for session and user before success. Signup sends preferred_name and callback URL. Without a session it goes to verification. The required checkbox at line 258 is a local acknowledgement. The durable terms record is written at onboarding completion. Recovery uses /auth/reset-password. AuthCallback.tsx:4–17 checks callback errors and session. ProtectedRoute and App.tsx:14–145 distinguish session presence from completed onboarding.

**Setup.** OnboardingFlow.tsx:325–406 renders Welcome → About → Consent → BasicInfo → MenstrualHistory → HealthQuestions → GoalSelection → Review → Complete. ConsentStep separates required terms from optional research. Basic info checks name, age or DOB, height and weight. Menstrual validation checks dates and numeric ranges. Health context includes conditions, medication, family history and stage. Review permits edits. State is local React state with refs for pending saves and completion retries. Saves happen on navigation, not per keystroke. This is basic history only.

**Dashboard.** Dashboard.tsx:145–245 loads a profile, up to 31 dates of logs, 12 cycles and up to 10 wearable rows across today and yesterday. Check-in and cycle writes update local state from server responses. healthAnalytics.ts:5–28 builds 7/30-day chart points and rolling seven-day summaries. Missing pain stays a gap. The UI includes loading, retry, save feedback and empty states. No fallback to initialEntries was found. The mock module still supplies labels and dateKey. Wearable values come from records. The assessment goal shows explanatory copy, without inference.

**Reports and settings.** ReportDialog.tsx:26–66 displays a rolling count, recorded cycle information and up to seven recent entries from loaded data. There is no generated file, persistent report, clinician-sharing flow or assessment history page. Profile is read for display. Settings is marked Soon. Navigation scrolls to sections. Consent history and profile writes have client methods without patient controls.

**Presentation.** F/index.css:6–16,23–44 defines green translucent surfaces, dark tokens, focus outlines, responsive layout at 1100/800/560 px, backdrop fallback and reduced motion. ThemeProvider.tsx:4–14 tracks system/light/dark. AuthenticationExperience.tsx:29–140,269 implements intro, reversible form motion and welcome state. The dialogs use native dialog behavior and check-in restores focus. This is a source review of responsiveness and motion. No visual, contrast or screen-reader certification was performed.

## 6. Backend implementation review

B/main.py:43–100 sets CORS, request IDs and private no-store headers for normal non-health API responses. ApiError, request validation and unexpected errors have separate handlers. B/api/dependencies.py resolves the bearer identity and request client. B/core/security.py:103–223 checks role, UUID and configured verification strategy. JWT verification checks signature, audience, issuer and expiry. Auth API mode delegates verification. R/me.py:20–36 reads a profile projection and returns not_started when absent.

B/schemas/common.py:11–37 defines goals, steps, questionnaire kinds, symptom and consent vocabularies. Profile upserts use exclude_unset and clear the alternate age source. Daily writes serialize the full model. R/onboarding.py:68–96 writes a draft and profile step separately. Completion computes a canonical request hash and calls a single database transaction. R/questionnaires.py:42–58 maps questionnaire_version to version. B/services/supabase_client.py:18–52,72–159 handles HTTP headers, selection, insertion, updates and RPC. Duplicate keys map to 409, access denial to 403 and selected database input errors to 400. Pydantic failures normally return 422. No report, inference, model training or research export router was found.

## 7. Database implementation review

**Migration evidence only.** V1 defines five tables. V2 extends them and adds four. The active deployment and migration history were not inspected. The following is the combined intended schema. Common owner keys use UUID user_id referencing auth.users(id) with cascading deletion. Most default to auth.uid(). The submission ledger supplies its owner explicitly. Ordinary record IDs default to generated UUIDs and creation times to timestamptz now().

| Table and definition | Important columns, constraints and relationships |
|---|---|
| profiles · V1:3–18, V2:64–121 | user_id PK, display_name text 1–80, date_of_birth date or age_years smallint 10–120, mutually exclusive. height_cm and weight_kg numeric(5,2), timezone text, goal_preference tracking/assessment/both, status defaults not_started, step, version v1, completion timestamp iff completed. |
| questionnaires · V1:20–36, V2:126–167 | id PK, kind defaults basic_onboarding, version and schema_version text, optional ordered period dates, nonempty answers jsonb object, skipped_question_ids text[] default empty, submitted_at, optional idempotency_key unique per owner when present. Patient insert/read, no ordinary update/delete in V2. |
| daily_logs · V1:38–59, V2:172–218 | id PK, unique owner + log_date date. V2 permits null pelvic_pain smallint 0–10. bleeding text, legacy fatigue smallint 0–10, period_started boolean, fatigue_level, symptoms text[], daily_impact and medication_taken constrained vocabularies. |
| wearable_daily · V1:61–79, V2:223–229 | id PK, unique owner + date + provider. At least one of nonnegative steps, sleep_minutes 0–1440 or positive resting_hr_bpm. Adds source_record_id and imported_at. Patient reads only. |
| screening_results · V1:82–98, V2:234–255 | id PK, model_version, ordered date window, nullable numeric score bounded 0–1, explanation jsonb, assessment_type, status, result_summary jsonb, is_research_demo default true, dataset and feature versions. No patient-facing route or report table. |
| onboarding_drafts · V2:260–310 | user_id PK, one mutable checkpoint, current_step defaults consent, questionnaire/schema versions default v1, answers jsonb default empty object, skipped IDs empty array, optional goal and timestamps. |
| consent_records · V2:315–352 | id PK, purpose terms_privacy/research/doctor_report_sharing, decision granted/declined/withdrawn, policy_version, captured_at, capture_source and optional key unique per owner and purpose. Append-only for patients. |
| menstrual_cycles · V2:357–402 | id PK, unique owner + start_date, optional end_date ≥ start, flow, source default patient_reported, notes up to 500 characters, timestamps. |
| onboarding_submissions · V2:409–432 | id PK, unique owner + idempotency_key, request_hash, questionnaire_id FK with delete restriction, completed status, stored JSON response and timestamp. |

**Completion.** V2:446–735 defines complete_onboarding with security definer, pinned search path and auth.uid(). It validates core inputs, locks by user and key, replays matching requests, rejects conflicting reuse, upserts profile, inserts questionnaire, terms and optional research events, optionally inserts a cycle, removes the draft and records the response. Existing cycle starts are left alone. A new key is a separate submission. The ledger is not a one-completion-per-account constraint.

**Missingness matters.**

| Input | Current representation | Interpretation |
|---|---|---|
| No log for date | No row | Unknown day. |
| Skipped pain / reported zero | NULL / 0 | Distinct through chart and backend. |
| Skipped bleeding / selected None | NULL / 'none' | Distinct. Non-bleeding observations require explicit None. |
| No symptom choice / explicit absence | UI sends [] for both | Backend reserves NULL for unanswered and [] for explicit absence. Existing empty arrays have uncertain provenance. |
| No / Yes in onboarding | Nonempty UI strings in answers | Preserve explicit negative responses. Do not coerce nonempty strings to booleans. |
| Blank, unseen or conditional detail | Omitted answer plus skipped ID | A detail hidden after No looks like a deliberate skip. Drafts also mark future questions skipped. |
| All optional answers blank | onboarding_skipped_all_optional=true | Technical marker satisfying nonempty JSON, never a symptom feature. |
| No research choice | Null input, no research event | No affirmative permission. Decline and withdrawal are distinct events. |

## 8. API endpoint inventory

Locally generated app.openapi() yielded 13 paths and 17 operations. Prefix every path below with /api/v1. All except health require authenticated dependencies. Source anchors are relative to R. The frontend also calls Supabase Auth directly for signup, password login, verification resend, session refresh, recovery, password update and logout.

| Method and path | Request → response and storage | Source |
|---|---|---|
| GET /health | Static service status, no DB check | health.py:8 |
| GET /me | Identity → role, email, profile existence, goal, status and step | me.py:15 |
| GET /patient/profile | Owner → profile or 404 | profiles.py:16 |
| PUT /patient/profile | Editable subset → merged profile | profiles.py:37 |
| GET /patient/onboarding | Owner → draft including exists, step, versions, answers, skips and goal | onboarding.py:30 |
| PUT /patient/onboarding | Step and snapshot → upserted draft and separate profile hint | onboarding.py:58 |
| POST /patient/onboarding/complete | Key, profile, terms, optional research, answers, cycle → status, time, goal, questionnaire and optional cycle IDs, replay flag | onboarding.py:99 |
| POST /questionnaires | Kind, versions, optional period, answers, skips and key → inserted questionnaire | questionnaires.py:36 |
| GET /questionnaires | Optional kind, limit and offset → descending owner history | questionnaires.py:62 |
| GET /questionnaires/{questionnaire_id} | UUID and current owner → response or 404 | questionnaires.py:86 |
| GET /patient/daily-logs | Optional from/to, limit and offset → sparse rows by descending date | daily_logs.py:18 |
| PUT /patient/daily-logs/{log_date} | Date and nullable observations → merged daily record | daily_logs.py:51 |
| GET /patient/cycles | Optional from/to, limit and offset → cycle history | cycles.py:18 |
| POST /patient/cycles | Start, optional end, flow, source and notes → cycle | cycles.py:53 |
| GET /patient/consents | Optional purpose, limit and offset → events newest first | consents.py:16 |
| POST /patient/consents | Purpose, decision, policy version, source and optional key → appended event | consents.py:40 |
| GET /patient/wearables | Optional from/to, limit and offset → owner measurements | wearables.py:18 |

## 9. End-to-end data flow diagrams

```text
Signup → Supabase Auth → session or email verification → callback
Login  → Supabase Auth → AuthProvider → gate → GET /me → profiles
                                             ├─ completed → dashboard
                                             └─ otherwise → GET draft → setup

Step transition → PUT draft → onboarding_drafts → profile step hint
Review → POST complete → complete_onboarding → profile + questionnaire
                            ├─ terms + optional research + optional cycle
                            └─ clear draft + ledger → receipt → CompleteStep

CheckInDialog → PUT daily log → daily_logs → DTO → Dashboard state
Profile + logs + cycles + wearables → Dashboard → chart + ReportDialog
Generic questionnaires API ↔ questionnaires    [no patient history screen]
Consent event API ↔ consent_records            [no withdrawal screen]
```

## 10. Frontend–backend–database integration status

Each row describes the source path. Local simulations are detailed in §12. No row constitutes a live authenticated pass.

| Workflow | Entry, processing and return | Status |
|---|---|---|
| 1 Registration | AuthenticationExperience → SDK signUp → Supabase auth.users and preferred-name metadata → verification or confirmed session. No FastAPI profile insert at this step. | Wired. Email delivery and callback allowlist unverified. |
| 2 Login | signInWithPassword → session → welcome → continue to /onboarding → GET /me → profile projection → gate. Home also resolves status. | Mocked success and errors tested. See H01 and H04. |
| 3 Onboarding | OnboardingFlow validates setup → complete POST → hash and RPC → tables in §7 → receipt → CompleteStep → dashboard. | Simulated backend success. Deployment and real replay pending. |
| 4 Symptom submission | CheckInDialog → apiClient.upsertDailyLog → PUT by date → normalized Pydantic data → daily_logs → mapped state. No historical form calls POST /questionnaires. | Daily path wired with H02 and H03. Historical path incomplete. |
| 5 Questionnaire storage | buildQuestionnaireAnswers → completion RPC → basic_onboarding row. Separate POST /questionnaires stores a versioned row. Owner GET list/detail returns DTOs. | Storage implemented in SQL and simulated tests. No frontend history client. |
| 6 Progress sync | Step changes → PUT snapshot → draft and optional profile hint. On mount GET restores selected fields and step. | Partial. H04–H05. |
| 7 Dashboard | DashboardGate → GET /me → four concurrent patient reads → DTO conversion, local charts, counts and cards. POST cycle updates local list. | Implemented. Partial failure and date-window issues M01–M02. |
| 8 Report | Reports button → ReportDialog → local weeklySummary and recent rows → modal. No extra API call or stored artifact. | Descriptive snapshot only. M03. |
| 9 Research choice | ConsentStep → draft choice → completion RPC → optional event. GET/POST consents support later decisions including withdrawn. | Partial. API withdrawal simulated. No patient withdrawal path or downstream research consumer. |
| 10 Returning user | AuthProvider.getSession and auth events → gate → profile status → draft restore or dashboard refetch. | Session restoration mocked. Interrupted saves and account transitions need verification. |

## 11. Security and privacy review

- **Identity and isolation.** The SDK is the sole password identity. Route guards support UX. Server dependencies verify identity, owner filters scope reads and writes generally rely on auth.uid() defaults. The PostgREST client forwards the caller token. Role authenticated identifies a signed-in user, with no separate clinical staff authorization model in the inspected routers.
- **SQL boundaries.** V1 owner policies and V2 grants limit normal writes. Drafts and cycles have owner policies, questionnaire deletion is removed, consent events are append-only and ledger reads are owner-scoped. Completion has elevated execution rights with explicit identity checks. Direct authenticated grants exist, so important integrity rules need database coverage too. Hosted grants and effective policies remain unknown.
- **Data handling.** Active onboarding uses memory and remote drafts. Legacy F/services/onboardingStorage.ts:8–34 still contains a browser draft writer with no active import found. AuthProvider.tsx:6–14 clears prototype keys. Theme and intro flags are separate. SDK session persistence is separate from health answer storage. No real patient data, browser session, credential values or deployed rows were inspected.
- **Consent.** Terms, research and report sharing are distinct purposes. A draft choice is not an effective grant. No research consumption or export enforcement was demonstrated. Require an effective, current affirmative decision before any future use. Do not infer permission from a goal or from a historical grant alone.
- **Experimental visibility.** No prediction appears in the inspected patient UI. V1:94–98 and V2:234–255 retain owner reads of screening_results regardless of demo flag or status. supabase/tests/rls_regression.sql:330–354 explicitly expects own-row visibility. This is a release constraint even if the table is currently empty.
- **Limits.** Read-only source and local functional review. No penetration testing, authenticated cloud queries, writes or production compliance assessment.

## 12. Existing test results and missing test coverage

| Executed here | Result and limits |
|---|---|
| frontend · npm.cmd test | **12 passed in 3 files**. App.test.tsx covers initial routing, signup presentation and local flag rejection. AuthenticationExperience.test.tsx uses SDK and API mocks for success, failures, duplicate submit, recovery, callback, restoration and sign-out. healthAnalytics.test.ts covers missing pain and recorded days. |
| frontend · npm.cmd run typecheck and npm.cmd run lint | Both ran without reported diagnostics. No production bundle was built. |
| backend · .venv Python -m pytest -q --tb=no --disable-warnings | **13 passed, 56 warnings**. Warning details were suppressed and remain unclassified. test_security.py contains six verification tests including rotation, invalid claims and Auth API mode. test_schemas.py contains five validation tests. test_api.py:274–432 covers health, CORS, unauthenticated rejection and a fictional two-user workflow with overridden dependencies and FakeInMemorySupabase. |
| In-memory contract checks | Generated OpenAPI inventory. QuestionnaireCreateRequest accepted an unregistered version with an answered ID also in skipped_question_ids. DailyLogUpsertRequest with only pain=0 emitted nulls for omitted fields in model_dump. No database writes. |

**Earlier session observations, not rerun here.** Local health returned 200 and anonymous /me returned 401. Hosted Auth settings responded, invalid fictional credentials were rejected and an anonymous zero-row profile request returned 401 with database code 42501. These establish reachability and denial only. They do not verify a valid login, V2 presence, profile access or separation of two authenticated accounts.

**Not executed.** frontend/e2e/auth-integration.spec.ts, smoke.spec.ts and auth-motion-capture.spec.ts use browser mocks and layout or capture checks. The configured Playwright Chromium executable was absent. No browser was installed. supabase/tests/rls_regression.sql requires disposable SQL fixtures and writes records. docs/rls_test_results.md describes an earlier isolated PostgreSQL run with simulated Auth. backend/scripts/verify_live_supabase.py:153–183 submits writes. It, Postman requests and endosense-db scripts were excluded. No hosted migration, positive authentication, real PostgREST upsert, rollback, RLS or performance test is claimed.

**Missing coverage in priority order** · Test mobile logout and rejection, account switching in an open draft, missing versus explicit responses across reloads, legacy field preservation, slow and reversed saves, inaccessible status and draft endpoints, duplicate completion after reload, current consent after withdrawal, visibility of experimental rows, incomplete dashboard feeds, calendar boundaries and accessibility across themes. Use a disposable environment and fictional identities for persistence tests.

## 13. Identified bugs and incomplete functionality

Issue IDs below distinguish active defects from future release gates. Critical denotes possible privacy or serious integrity impact. High denotes a broken core workflow or significant integration risk. Medium denotes incomplete or inconsistent behavior. Low denotes usability or maintenance. Each source reference uses the path key in §1. The next section orders the work.


### C01 · Experimental result visibility · Critical

**Module and evidence** — V1:94–98, V2:234–255, supabase/tests/rls_regression.sql:330–354

Patients should see only approved output. Owner SELECT remains independent of status and demo flag. The SQL test expects owner access.

**Recommended action** — Keep experimental rows outside patient-readable results or enforce approved visibility in grants and policies. Verify all statuses with disposable roles before storing results.

**Dependencies** — Database and clinical release policy
**Verification** — SQL inspection, conditional on deployment and data

### C02 · Draft state can outlive its owner · Critical

**Module and evidence** — F/App.tsx:24–50,84–100, F/pages/onboarding/OnboardingFlow.tsx:133–171, F/services/apiClient.ts:37–56

Each session should start from its own state. Onboarding is not keyed by user. On an in-place identity change the effect merges into previous state and an absent or failed draft does not clear it. Requests obtain the current session.

**Recommended action** — Reset the whole setup subtree and pending operations on identity changes. Bind saves and retries to the initiating account. Test a fictional account change without a full reload.

**Dependencies** — Auth provider and draft lifecycle
**Verification** — Static risk, no cross-user disclosure observed

### H01 · Sign-out unavailable or silently unsuccessful · High

**Module and evidence** — F/components/navigation/Navigation.tsx:43–47,56–69, F/index.css:13, F/pages/patient/Dashboard.tsx:186–192, F/pages/auth/AuthenticationExperience.tsx:269

Sign-out should be accessible and confirmed. At ≤800 px the sidebar is hidden and the dock has no logout. Setup lacks a logout control. Dashboard suppresses failures. Return to sign in resets presentation only.

**Recommended action** — Provide an accessible account action across protected screens, handle failure, and verify session termination and back navigation on mobile and desktop.

**Dependencies** — AuthProvider and responsive navigation
**Verification** — Inspected, mocked desktop success only

### H02 · Untouched symptoms become explicit absence · High

**Module and evidence** — F/components/dashboard/CheckInDialog.tsx:7–14,123–136, F/services/apiClient.ts:231,289, B/schemas/daily_log.py:24–43

Unanswered should remain null. Empty initialization, null coalescing on reads and unconditional arrays on writes erase that state. A blank form can count as a logged day.

**Recommended action** — Support null, explicit none and selected codes. Agree how completely blank logs count. Test all states through save, reload and edit. Treat legacy [] as ambiguous.

**Dependencies** — UI types, analytics and data dictionary
**Verification** — Inspected, backend distinction tested

### H03 · Editing a log can clear unrepresented values · High

**Module and evidence** — F/services/apiClient.ts:284–292, R/daily_logs.py:63–72, B/schemas/daily_log.py:37–44

An edit should retain independent values. The client omits period_started and legacy numeric fatigue. Full model serialization supplies null for both on merge.

**Recommended action** — Agree replacement versus partial update semantics. Preserve omitted fields and allow deliberate clearing. Verify editing an existing fictional row containing both legacy fields.

**Dependencies** — API contract and PostgREST
**Verification** — Serialization reproduced locally, database effect inferred

### H04 · Failed account or draft reads look like fresh setup · High

**Module and evidence** — F/App.tsx:84–100, F/pages/onboarding/OnboardingFlow.tsx:140–166,195–206,332

Unavailable status should block replacement. OnboardingGate ignores apiError, and failed hydration exits loading with initial data. A later navigation can replace a saved draft. Draft warnings are passed only to ConsentStep.

**Recommended action** — Distinguish verified absence from failure, block saves until hydration succeeds and provide retry and persistent save status on every step.

**Dependencies** — Gate and draft API
**Verification** — Inspected

### H05 · Overlapping checkpoints can regress progress · High

**Module and evidence** — F/pages/onboarding/OnboardingFlow.tsx:173–206,282–305, R/onboarding.py:68–83, V2:538–547,689

Latest accepted step should win. Fire-and-forget saves use a sequence only for notices. Profile hint and draft are separate writes. A late request can recreate a cleared draft. No in_progress transition is made here.

**Recommended action** — Serialize or version saves, make status and checkpoint consistent, reject stale writes after completion and test reversed responses plus retry.

**Dependencies** — Server revision contract and completion transaction
**Verification** — Inspected concurrency risk

### H06 · Research withdrawal inaccessible to patients · High

**Module and evidence** — F/components/onboarding/steps/ConsentStep.tsx:44–60, F/services/apiClient.ts:308–320, R/consents.py:16–54, V2:315–352

Patients should review and withdraw independently. Onboarding captures a choice but no settings UI uses the consent methods. Raw event history alone does not enforce effective permission.

**Recommended action** — Add current-decision display and append-only withdrawal after policy approval. Define ordering and policy-version rules and verify that withdrawal blocks future research use without blocking tracking.

**Dependencies** — Consent governance and settings
**Verification** — API withdrawal simulated, UI gap inspected

### H07 · Questionnaire contract admits contradictions · High

**Module and evidence** — B/schemas/questionnaire.py:19–35, B/schemas/onboarding.py:26–31,62–67, V2:127–151, F/pages/onboarding/OnboardingFlow.tsx:44–76

Versioned answers should have defined IDs, value types and mutually exclusive answer states. Free-form JSON and arbitrary versions allow overlaps. Hidden details and unvisited fields are counted as skipped.

**Recommended action** — Approve a version registry and per-kind validator. Distinguish unanswered, explicit skip, not applicable, declined and negative. Check disjoint IDs, duplicates, ranges and version compatibility. Keep historical content pending.

**Dependencies** — Mentor, clinical and data owners
**Verification** — Overlap and unregistered version reproduced in local model

### H08 · Authenticated deployment remains unverified · High

**Module and evidence** — backend/tests/test_api.py:274–432, backend/scripts/verify_live_supabase.py:57–64,153–183, docs/rls_test_results.md:3–8

Release requires real SDK → JWT → API → RLS evidence. Mocks, earlier SQL fixtures and anonymous denial cannot establish that path.

**Recommended action** — With separate authorization, verify the deployed migration inventory and run controlled two-account tests on disposable infrastructure, including conflict, rollback, isolation and logout.

**Dependencies** — Approved test project and fictional confirmed accounts
**Verification** — Verification gap, no outage established

### M01 · Cycle summary can undercount and misdate · Medium

**Module and evidence** — F/pages/patient/Dashboard.tsx:157–164,234–240,333, F/components/dashboard/ReportDialog.tsx:43–53

Counts labelled since cycle start should cover that interval. Logs cover at most 31 dates. Cycle day rounds elapsed milliseconds from local noon, which can shift near midnight or clock changes.

**Recommended action** — Use calendar-date differences. Fetch the required interval or label partial coverage and distinguish unknown days. Test long intervals and daylight-saving boundaries.

**Dependencies** — Date conventions and query limits
**Verification** — Inspected

### M02 · Optional feed failures hide useful data · Medium

**Module and evidence** — F/pages/patient/Dashboard.tsx:160–180,274–282,386,403

Available records should remain usable. Promise.all rejects on wearable failure while any profile failure becomes null. Two days without measurements produce No wearable connected even when connection status is unknown.

**Recommended action** — Handle feeds independently. Separate 404, offline and permission errors. Label missing recent measurements accurately.

**Dependencies** — Dashboard query state
**Verification** — Inspected

### M03 · Profile editing, history and durable reports absent · Medium

**Module and evidence** — F/App.tsx:124–145, F/pages/patient/Dashboard.tsx:266–271,453–472, F/services/apiClient.ts:248–329, R/questionnaires.py:62–105

If required for release, users need profile controls and owned history. Avatar is display-only, history API lacks a client, and summary is transient. No approved historical instrument or export service exists.

**Recommended action** — Confirm scope first. Wire profile and owner history when approved. Define report range, provenance and separate sharing permission before export. Defer historical questions.

**Dependencies** — Product and clinical scope
**Verification** — Inspected scope gap

### M04 · Validation and error messages are inconsistent · Medium

**Module and evidence** — B/schemas/common.py:146–166, B/main.py:73–86, B/services/supabase_client.py:26–38, F/services/apiClient.ts:62–76

Invalid input should yield safe, actionable field feedback. Before validators call strip on assumed strings. Unsupported symptom errors interpolate input. Selected SQL messages pass through. Client reads the summary only.

**Recommended action** — Validate types before normalization, use fixed error codes and safe field messages, and test malformed fictional values and redaction.

**Dependencies** — Shared error contract
**Verification** — Inspected, no real input examined

### M05 · Date and version boundaries are incomplete · Medium

**Module and evidence** — R/daily_logs.py:51–66, B/schemas/cycle.py:30–40, F/pages/onboarding/OnboardingFlow.tsx:80–110,144–154,189–190

Tracking should follow agreed local-date rules and resume compatible drafts. Daily path dates lack a future bound, cycle end checks ordering only, and hydration ignores saved version while writes use v1.

**Recommended action** — Agree patient time zone and future-entry rules. Validate consistently and explicitly convert or block incompatible drafts.

**Dependencies** — Date policy and version registry
**Verification** — Inspected

### M06 · Completion retries are scoped to one in-memory key · Medium

**Module and evidence** — F/pages/onboarding/OnboardingFlow.tsx:129–130,209–211,279–284, V2:409–422,538–554,600–661

An uncertain response should resolve to one logical completion. A remount or another tab can supply a fresh key. The SQL lock and ledger distinguish keys, allowing separate submissions.

**Recommended action** — Define repeat-completion semantics, reconcile status before retry and test two tabs plus response loss. Keep health answers out of browser storage.

**Dependencies** — Completion policy and H05
**Verification** — Same-key simulated, new-key risk inspected

### L01 · Progress and navigation labels drift · Low

**Module and evidence** — F/components/onboarding/OnboardingLayout.tsx:18,53–57, F/components/onboarding/steps/AboutStep.tsx:144, ConsentStep.tsx:23–24, ReviewStep.tsx:50–51, F/components/navigation/Navigation.tsx:30–36

Progress should match the flow. About defaults to 1 of 5, consent repeats 1 of 7 and review uses 6 of 7. Overview remains active across section jumps.

**Recommended action** — Derive progress from one ordered step definition and update current section semantics. Verify keyboard announcements.

**Dependencies** — UI navigation
**Verification** — Inspected

### L02 · Legacy helpers and documentation obscure active behavior · Low

**Module and evidence** — docs/architecture.md:3–7, docs/questionnaire_data_contract.md:3–11, F/services/onboardingStorage.ts:8–34, F/data/mockHealthData.ts:4–15

Documentation should identify the active implementation. Older descriptions predate FastAPI and SQL. Unused draft storage and mixed fixtures and runtime utilities invite accidental reuse.

**Recommended action** — Update the implementation map, separate fixtures from labels and date helpers, retire unused storage writers and add a storage regression test.

**Dependencies** — Documentation and frontend cleanup
**Verification** — Inspected, no active legacy draft call found

## 14. Prioritized issue table

Priority combines impact with the point at which exposure begins. C01 is a gate before writing experimental results. C02 and H01–H05 matter during ordinary use.

| ID | Severity | Issue | Verification |
|---|---|---|---|
| C01 | Critical | Experimental result visibility | SQL inspection, conditional on deployment and data |
| C02 | Critical | Draft state can outlive its owner | Static risk, no cross-user disclosure observed |
| H01 | High | Sign-out unavailable or silently unsuccessful | Inspected, mocked desktop success only |
| H02 | High | Untouched symptoms become explicit absence | Inspected, backend distinction tested |
| H03 | High | Editing a log can clear unrepresented values | Serialization reproduced locally, database effect inferred |
| H04 | High | Failed account or draft reads look like fresh setup | Inspected |
| H05 | High | Overlapping checkpoints can regress progress | Inspected concurrency risk |
| H06 | High | Research withdrawal inaccessible to patients | API withdrawal simulated, UI gap inspected |
| H07 | High | Questionnaire contract admits contradictions | Overlap and unregistered version reproduced in local model |
| H08 | High | Authenticated deployment remains unverified | Verification gap, no outage established |
| M01 | Medium | Cycle summary can undercount and misdate | Inspected |
| M02 | Medium | Optional feed failures hide useful data | Inspected |
| M03 | Medium | Profile editing, history and durable reports absent | Inspected scope gap |
| M04 | Medium | Validation and error messages are inconsistent | Inspected, no real input examined |
| M05 | Medium | Date and version boundaries are incomplete | Inspected |
| M06 | Medium | Completion retries are scoped to one in-memory key | Same-key simulated, new-key risk inspected |
| L01 | Low | Progress and navigation labels drift | Inspected |
| L02 | Low | Legacy helpers and documentation obscure active behavior | Inspected, no active legacy draft call found |

## 15. Recommended development sequence

1. **Establish the baseline.** Identify the approved disposable project and V2 deployment state. Record reproducible environment setup and review warnings. Require a real two-account integration run before release.
2. **Protect session boundaries.** Resolve C02, H01 and H04. Acceptance requires switching users without stale state, visible sign-out at mobile widths and no writes following failed hydration.
3. **Protect saved records.** Resolve H02, H03, H05 and M06 together. Require round-trip tests for null, zero, explicit absence and omitted legacy fields, plus delayed checkpoints and replay after interruption.
4. **Set data and consent rules.** Resolve C01, H06, H07, M04 and M05. Require approved versions, safe errors, effective withdrawal and verified restrictions on experimental output before any research use.
5. **Complete patient features.** Address M01–M03 and L01–L02. Verify partial outages, summary coverage, profile updates, mobile keyboard access, light/dark/system and reduced motion. Keep the existing Botanical Glass components.
6. **Repeat the integration suite.** Collect sanitized results for Auth, FastAPI, actual PostgREST, grants, RLS, atomicity and patient controls. Review any future schema proposal separately as an additive change. No migration is authorized by this report.

## 16. Questions requiring clarification from the project mentor

1. Which environment is disposable, which migration versions have actually been applied, and who owns the controlled two-account verification?
2. Should onboarding completion be unique per account, per questionnaire version or per deliberate reassessment? When should in_progress first appear?
3. Which answer states must be separately recorded, and should a blank daily entry count as a check-in? How should existing ambiguous empty arrays be treated?
4. Is daily_logs the authoritative daily source, and should the generic daily_checkin questionnaire kind remain available? How are old versions interpreted?
5. What approved privacy text and policy version apply at signup and onboarding? What is the effective time and scope of research withdrawal, including prior exports?
6. Which profile fields, history, export and sharing capabilities belong in the next release? Is the summary rolling seven days or calendar week?
7. What local-date and time-zone rules govern backfill, future entries, travel and cycle boundaries?
8. Who approves the historical instrument, experimental-output access, validation criteria and any eventual patient-facing release?

## 17. Final assessment of readiness for future ML integration

**Ready for interface planning and fictional contract tests only.** Identity, timestamps, instrument versions, daily observations and consent events are useful foundations. A model-ready dataset cannot be established from this review. The repository contains no approved historical instrument, demonstrated research eligibility pipeline, verified feature mapping, outcome-label definition, model implementation or validated patient output.

Before handover, provide a versioned dictionary with units and answer-state semantics, a source-of-truth map across instruments, a consent eligibility specification, documented observation windows and provenance, and fictional round-trip fixtures. Require independent review of data quality, labels, patient-level evaluation splits, validation and output visibility. Keep descriptive tracking separate from experimental classification. No historical questions, scoring rules, predictions or training procedures were implemented.
