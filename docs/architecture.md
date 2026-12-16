# System architecture

**Status:** Proposed target architecture; decisions marked pending need team approval. No production backend or migrations are implemented in this checkout.

## Current implementation and proposal

The repository currently contains a React, TypeScript and Vite prototype with the Botanical Glass patient dashboard, reusable Kokonut UI components, themes, charts, mock fictional health data, and a seven-step onboarding flow. The onboarding draft and completion marker currently use browser storage; this is prototype behavior and must be replaced before real health data is entered. The `feature/endosense-database` branch contains an initial Supabase migration, but it is not present on `main` and must not be assumed deployed.

The proposed target uses Supabase Auth for signup, email verification, login and recovery, and hosted Supabase PostgreSQL for application storage. Hosted Supabase stores data in the cloud. React calls Supabase for appropriate user-scoped operations and calls FastAPI for analytics, report generation and any research inference. FastAPI validates the Supabase access token against Supabase identity (including signature, issuer, audience and expiry as configured), obtains the stable Auth UUID, and enforces patient-level authorization on every request. It must not issue a second password identity or accept a client-supplied patient ID as authority. PostgreSQL RLS remains a separate defense for direct client access; privileged service-role operations are server-only.

FastAPI owns deterministic statistical monitoring, report generation and the boundary to research inference. Python research services handle dataset-specific preprocessing and experiments. SHAP is experimental; MLflow tracks dataset/feature definitions, candidate runs, evaluation and approved model versions. Candidate models are evaluated offline and require explicit independent approval. They are never promoted automatically from an individual clinician's feedback.

```mermaid
flowchart LR
  Patient[Patient] --> Web[React and TypeScript]
  Web --> Auth[Supabase Auth]
  Web -->|Scoped requests| DB[(Hosted Supabase PostgreSQL)]
  Web -->|Supabase access token| API[FastAPI]
  API -->|Validate identity and authorize| Auth
  API -->|Authorized service access| DB
  API --> Stats[Statistical monitoring]
  API --> Reports[PDF reports]
  API --> Research[Isolated research inference]
  Research --> MLflow[MLflow model registry]
```

## Data and model boundaries

Engine 1 is patient-facing personalized statistical monitoring based on a patient's own daily symptoms and menstrual history, with optional explicitly sourced wearable data. Missing values remain unknown; no wearable measurement is inferred. Engine 2 is an experimental questionnaire-based classifier using only a separately verified research dataset and compatible features. Do not combine unrelated datasets or silently translate incompatible variables. Until appropriately validated, the patient-facing assessment presents a descriptive symptom summary, not an unvalidated classifier score or diagnosis. Classifier outputs remain in research demonstrations. Longitudinal predictive modelling is future research requiring suitable labelled longitudinal data. Provide urgent-care guidance independently of either engine and obtain clinician review of its wording.

Research eligibility requires separate affirmative research consent, eligibility checks and suitable verified labels. De-identification, feature compatibility, dataset provenance and institutional review are gates, not assumptions. Doctor sharing consent is separate. Clinician feedback is stored for review; it does not trigger automatic retraining or deployment.

## Module ownership and dependencies

| Module | Responsibility | Depends on |
| --- | --- | --- |
| React patient experience | Auth screens, resumable onboarding, dynamic dashboard, questionnaires and consent UX | Supabase Auth, approved API contracts, design system |
| Supabase | User identity, PostgreSQL storage, RLS, migrations and backups | Approved schema, project configuration |
| FastAPI | Token validation, patient authorization, validated APIs, statistical calculations and PDF generation | Supabase identity/JWKS configuration, PostgreSQL, Python schemas |
| Statistical service | Personal summaries and trends from recorded values | Authorized patient records, explicit missingness rules |
| Research/ML | Dataset verification, compatible feature pipelines, experiments, SHAP, offline evaluation and MLflow tracking | Independent consent/eligibility, verified datasets, approved model governance |
| Clinician extension | Optional authorized report review and verified feedback | Patient-granted sharing, clinician identity and scope |

## Decisions pending team approval

Confirm Supabase direct-client versus API-mediated write boundaries; whether every health write is routed through FastAPI; hosted region and project ownership; retention/deletion policy; age/minor handling; consent text and legal/institutional review; clinician identity verification; API deployment and secret management; research dataset eligibility; and model release criteria. Do not collect real health information until the team's privacy, consent and hosting review is complete.

## Related documents

- [Patient workflow](patient_workflow.md)
- [Database schema proposal](database_schema.md)
- [API contract proposal](api_contract.md)
- [Questionnaire design](questionnaire.md)
- [Privacy design](privacy_design.md)
- [Frontend design system](frontend_design_system.md)
- [Development roadmap](development_roadmap.md)
