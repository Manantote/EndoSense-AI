# EndoSense AI

EndoSense is a patient tracking application for fictional test accounts. Supabase Auth supplies identity. React calls FastAPI, which verifies the session and forwards the patient's identity to Supabase PostgreSQL through PostgREST. Row-level security limits patient access.

## Run locally

1. Use the [backend setup](backend/README.md) to configure the test Supabase project and start FastAPI on port 8000.
2. In a second terminal, follow the [frontend setup](frontend/README.md) and open [localhost](http://localhost:5173).
3. Sign in with a verified fictional account. Check that the API and browser point to the same Supabase project. Local development can write to hosted storage.

For a new environment, review the V2 migrations and the separate [SQL safeguards and deployment notes](docs/task7_verification.md). Running the migrations alone does not install the scripts in supabase/review.

## Patient experience

- New patients can resume saved setup checkpoints. Completion saves the profile, questionnaire and consent decisions together. Optional health answers can stay unknown.
- Returning patients can edit their profile, log daily observations, review cycle and symptom history, and print a descriptive health summary. Missing measurements stay empty.
- Track My Health opens daily tracking. Assess My Symptoms puts the historical assessment preview first. Track and Assess shows both on one dashboard. Patients can change goals without repeating setup.
- The historical questionnaire awaits the approved dataset feature list. Its preview collects nothing. Patient predictions, training and automatic retraining are outside this release.
- Research consent is optional and can be withdrawn separately from tracking or report use.

## Verification

See [two-account write checks](docs/task4_live_verification.md), [hosted read coverage and limits](docs/task9_integration.md), and [validation and consent checks](docs/task7_verification.md). Browser regression tests use mocked services. Use only fictional records in hosted tests.

## Documentation

- [V2 questionnaire data contract](docs/questionnaire_data_contract.md)
- [Review of PR #6](docs/pr6_v2_questionnaire_review.md)
- [Architecture](docs/architecture.md)
- [Database schema](docs/database_schema.md)
- [API contract](docs/api_contract.md)
- [Questionnaire architecture](docs/questionnaire.md)
- [Privacy design](docs/privacy_design.md)
- [Patient workflow](docs/patient_workflow.md)
- [Frontend design system](docs/frontend_design_system.md)
- [Development roadmap and team responsibilities](docs/development_roadmap.md)
- [Dataset strategy](datasets/README.md)

## Development safety

Use fictional accounts and health information only. Never place sensitive health values, passwords, tokens, service-role keys or credentials in browser storage, source control, logs or screenshots. Missing responses remain unknown/null; do not invent wearable measurements or assume a cycle length or bleeding level. Research consent is optional and independent of ordinary product use and clinician report sharing. Do not merge unrelated research datasets. Provide clinician-reviewed urgent medical guidance independently of any experimental model.
