# API Contract

> **Status:** Draft Placeholder — Endpoint paths, request/response schemas, and status codes are `TBD`.

## Purpose

This document will specify the RESTful HTTP+JSON contract between the React frontend (`frontend/src/services/`) and the FastAPI backend (`backend/app/routers/` and `backend/app/schemas/`).

## Planned Endpoint Groups

- **Authentication & User Management (`/auth`, `/users`):** Registration, login, token refresh, profile retrieval, and consent updates. Exact payloads: `TBD`.
- **Patient Symptom & Cycle Tracking (`/cycles`, `/symptoms`):** Daily 30–60s questionnaire submission, cycle logging, and history queries. Exact payloads: `TBD`.
- **Wearable Data Import (`/wearables`):** Optional upload/import of wearable health data. Supported formats and validation rules: `TBD`.
- **Statistical Monitoring & Reports (`/monitoring`, `/reports`):** Personal statistical summaries and ReportLab PDF export endpoints. Exact payloads: `TBD`.
- **Experimental ML & SHAP (`/ml`):** Experimental risk assessment and SHAP explanation retrieval (strictly non-diagnostic). Exact payloads: `TBD`.
- **Doctor Portal & Clinical Feedback (`/doctor`, `/consultations`, `/feedback`):** Reviewing shared patient reports and submitting clinician-verified feedback. Exact payloads: `TBD`.

## Conventions

- Authentication scheme (JWT Bearer / cookie strategy): `TBD`
- Pagination, filtering, and error response envelope: `TBD`
- API versioning prefix (e.g., `/api/v1`): `TBD`
