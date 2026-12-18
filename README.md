# EndoSense AI

EndoSense AI is an academic prototype for personal menstrual and symptom tracking, descriptive health summaries and a separately governed research exploration. It is not a medical device and does not diagnose or recommend treatment. Experimental model outputs are not clinically validated and must not be presented as diagnoses or reliable patient risk assessments.

## Current implementation status

The `main` branch contains a React, TypeScript and Vite frontend prototype: a Botanical Glass patient dashboard, mock fictional health data, check-in and report dialogs, charts, responsive navigation and light/dark/system themes. It also contains a seven-screen onboarding flow (welcome, about, basic information, menstrual history, health questions, review, complete). The current onboarding stores drafts in `sessionStorage` and a completion flag in `localStorage`; this is prototype-only and must be replaced before entering real health data.

The remote `feature/endosense-database` branch contains an initial Supabase migration for five tables and setup documentation. It is not part of the inspected `main` tree and its migration has not been applied by this task. No FastAPI backend or ML inference implementation was found in the inspected main tree. See [the development roadmap](docs/development_roadmap.md) for planned work.

### Supabase authentication milestone (`feature/supabase-auth-integration`)

This branch integrates the approved Botanical Liquid Glass authentication UI with Supabase Auth. It includes email/password registration and sign-in, email confirmation resend, password recovery and reset, callback handling, session restoration and logout, and session-protected `/onboarding` and `/dashboard` routes. Development animation preview controls and synthetic success paths have been removed; the loading, success, and card-flip animations run only after real Supabase responses confirm success. The Supabase client accepts a publishable key or a legacy anon key and rejects non-public JWT roles.

Until the patient database schema and backend authorization work are approved, both protected patient routes show a safe authenticated setup placeholder. Authentication does not persist onboarding or health data, and client route protection does not replace Supabase RLS or FastAPI authorization. Do not collect real health information in this milestone.

The user reports completing manual live testing of authentication with the shared Supabase project. This is a user-reported result; it was not independently repeated as part of this repository update. Automated unit and browser tests use mocked Auth responses and do not create accounts or send email. See [authentication implementation and setup](docs/authentication_motion_design.md) for callback URL requirements and remaining dependencies.

## Proposed architecture (pending team approval)

- React and TypeScript frontend preserves existing UI and uses Supabase Auth for registration, sign-in, email verification and recovery.
- Supabase PostgreSQL stores application data with Row-Level Security (RLS). Hosted Supabase stores data in the cloud; choose and review the region and access policy before real use.
- FastAPI validates Supabase user identity and enforces patient-level authorization for analytics, PDF generation and research inference. Do not add a second password authentication system.
- Python supports statistical monitoring and isolated research experiments. SHAP explanations are experimental; MLflow tracks offline candidate evaluation and explicitly approved model versions.
- Personalized statistical monitoring is independent from questionnaire-based research classification. Until appropriately validated, patient-facing assessment is a descriptive symptom summary. Longitudinal prediction is future research requiring suitable labelled data.

```mermaid
flowchart LR
  Patient[Patient] --> Web[React and TypeScript]
  Web --> Auth[Supabase Auth]
  Web --> DB[(Hosted PostgreSQL with RLS)]
  Web --> API[FastAPI]
  API -->|Validate user and authorize| Auth
  API --> Stats[Personal statistics]
  API --> Reports[PDF reports]
  API --> Research[Research inference]
  Research --> Registry[MLflow model versions]
```

## Patient workflow

Welcome → create account/sign in → Supabase email verification → privacy agreement plus separate optional research choice → basic patient information → menstrual and medical history → goal selection → one dynamic dashboard. Goals are Track My Health, Assess My Symptoms, or Track and Assess, all in the same account. Preferences can change later. Tracking does not require a detailed assessment; immediate assessment does not require 30 days of tracking. Returning users resume saved onboarding or reach their personalized dashboard.

Read [the detailed workflow](docs/patient_workflow.md) and [frontend design system](docs/frontend_design_system.md). Preserve Botanical Glass, Taste Skill, Kokonut UI, ambient green backgrounds, frosted glass, Manrope/Inter, themes, motion, Recharts and responsive navigation.

## Documentation

- [Architecture](docs/architecture.md)
- [Database schema proposal](docs/database_schema.md)
- [API contract proposal](docs/api_contract.md)
- [Questionnaire architecture](docs/questionnaire.md)
- [Privacy design](docs/privacy_design.md)
- [Patient workflow](docs/patient_workflow.md)
- [Frontend design system](docs/frontend_design_system.md)
- [Development roadmap and team responsibilities](docs/development_roadmap.md)
- [Dataset strategy](datasets/README.md)

## Development safety

Use fictional accounts and health information only. Never place sensitive health values, passwords, tokens, service-role keys or credentials in browser storage, source control, logs or screenshots. Missing responses remain unknown/null; do not invent wearable measurements or assume a cycle length or bleeding level. Research consent is optional and independent of ordinary product use and clinician report sharing. Do not merge unrelated research datasets. Provide clinician-reviewed urgent medical guidance independently of any experimental model.

Architecture choices in the docs are proposed and pending team approval. No live database changes, backend implementation, model training or production deployment are implied by this documentation.
