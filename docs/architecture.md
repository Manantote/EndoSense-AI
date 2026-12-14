# System Architecture

> **Status:** Draft Placeholder — Technical specifications marked `TBD` will be finalized during Phase 2.

## Purpose

This document describes the end-to-end technical architecture of **EndoSense AI**, including service boundaries, data flow between patient-facing statistical monitoring and experimental ML inference, and deployment topology.

## 1. High-Level Components

- **Frontend (`frontend/`):** React.js + TypeScript + Vite SPA with Tailwind CSS, React Router, Recharts, and Axios.
- **Backend (`backend/`):** Python + FastAPI REST API with SQLAlchemy, Pydantic, Alembic, Argon2id authentication, and ReportLab PDF generation.
- **Database:** PostgreSQL (local instance for development; containerized/managed deployment `TBD`).
- **ML Engine (`ml/`):** Pandas, NumPy, Scikit-learn, XGBoost, SHAP, MLflow, and Joblib.

## 2. Separation of Concerns

- **Portal access:** The React, TypeScript, and Vite frontend uses Axios over HTTPS to reach FastAPI. The backend uses Argon2id for password hashing, JWT access tokens, and role-based access for the patient, doctor, and research portals.
- **Patient-Facing Statistical Monitoring:** Deterministic, non-diagnostic longitudinal trend calculations and cycle summaries.
- **Patient data and reporting:** PostgreSQL stores profiles, symptoms, cycles, optional wearable data, consent, and clinical feedback. The patient portal shows the dashboard, questionnaire, and calendar. ReportLab generates downloadable reports from personal statistics. The doctor portal supports review of reports shared with permission and records clinical feedback.
- **Experimental ML & Explainability:** Isolated research classification and SHAP explanation pipeline, clearly labeled as non-diagnostic.
- **Clinician-in-the-Loop Gate:** Controlled workflow for clinician-verified feedback and periodic model retraining.

See the [system architecture diagram](../README.md#6-system-architecture) and [complete application workflow](../README.md#7-complete-application-workflow).

### Research data and model approval

1. Confirm explicit research opt-in for patient records and check that a clinician has verified the clinical labels. Report-sharing consent is checked separately. De-identify eligible records before preprocessing and feature engineering.
2. Run scheduled retraining with Scikit-learn or XGBoost. Track the dataset version, feature configuration, and candidate run in MLflow. Evaluate the candidate on held-out data and review its SHAP explanations.
3. Require approval before promoting the candidate for research use. Record the evaluation results, approval, and approved model version in MLflow. If a candidate is rejected, keep the current approved version active.

## 3. Deployment & Infrastructure Decisions

- Reverse proxy / TLS termination: `TBD`
- Docker Compose & container orchestration: `TBD`
- Background job runner for periodic ML retraining & PDF generation: `TBD`
- MLflow tracking server hosting: `TBD`
