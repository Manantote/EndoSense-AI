# Development roadmap

**Status:** Proposed sequence; estimates, release gates and final owners need team agreement. No new pages, backend code or migration are created in this documentation task.

| Priority | Workstream | Main deliverables | Dependencies / acceptance gate |
| --- | --- | --- | --- |
| 0 | Architecture and privacy approval | Confirm auth, data boundary, Supabase region, consent, retention, age/jurisdiction review, schema and questionnaire versions | Team and institutional review; fictional accounts/data only |
| 1 | Supabase foundation | Reconcile feature-branch migration with proposal; additive migration plan; RLS and two-user isolation checks; Auth email verification setup | Inspect actual project and migration history; never overwrite live schema |
| 2 | Auth and resumable onboarding | Signup/sign-in/recovery, verified-email gate, separate consent choices, authenticated progress, goals saved per patient | Supabase Auth single identity; no health data in browser storage |
| 3 | Patient tracking MVP | Daily quick check-in, optional historical assessment, cycle history and one dynamic goal-dependent dashboard | Three questionnaire schemas/versioning; nullable values; one account; no minimum tracking duration for assessment |
| 4 | FastAPI and statistical service | Supabase token validation, patient authorization, validated contracts, summaries and private reports | Security review, RLS remains enabled, null/missingness semantics |
| 5 | Research pipeline | Verify datasets independently, compatibility map, experimental baseline, SHAP, MLflow candidate tracking | Separate consent/eligibility; offline evaluation; research-only outputs |
| 6 | Doctor extension | Patient-authorized expiring report share, clinician identity/scope, verified feedback and audit | Sharing consent independent of research; feedback never auto-trains/deploys |
| 7 | Validation and release readiness | Clinician review of wording and urgent guidance; usability, accessibility, security, backup and recovery review; project report | Do not claim clinical reliability without appropriate validation |

## Three-person responsibility proposal

| Teammate | Primary responsibility | Shared interfaces |
| --- | --- | --- |
| Member 1 — AI/ML | Dataset provenance and compatibility, independent preprocessing, research classifier, statistical/research evaluation support, SHAP experiments, MLflow candidate/version governance | Align feature schema with Member 3; report limitations to all |
| Member 2 — Frontend | Preserve Botanical Glass UI; auth and consent screens; onboarding resume and goal selector; dynamic dashboard; check-in/assessment/report UX and responsive behavior | Consume agreed Supabase/API contracts; avoid local storage for health data |
| Member 3 — Backend/database | Supabase schema/RLS/migrations, Auth configuration coordination, FastAPI token validation and patient authorization, questionnaire validation, persistence, stats/report APIs, audit and sharing permissions | Coordinate feature definitions with Members 1 and 2 |
| All | Privacy/consent review, clinician feedback on content, integration, documentation, demo safety and academic paper | Use fictional accounts and data; approve decisions together |

## Integrated patient application

Supabase Auth, FastAPI and owner-scoped storage support resumable onboarding, profile updates, daily and cycle history, optional research consent and withdrawal. The dashboard produces a printable descriptive summary. See [integration evidence](task9_integration.md) and the [V2 questionnaire contract](questionnaire_data_contract.md).

The historical assessment preview is disabled pending the feature list and review of the question set. Future work includes approving the inference contract and validating any proposed patient output. No automatic retraining is enabled.
