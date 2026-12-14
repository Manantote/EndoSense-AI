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

- **Patient-Facing Statistical Monitoring:** Deterministic, non-diagnostic longitudinal trend calculations and cycle summaries.
- **Experimental ML & Explainability:** Isolated research classification and SHAP explanation pipeline, clearly labeled as non-diagnostic.
- **Clinician-in-the-Loop Gate:** Controlled workflow for clinician-verified feedback and periodic model retraining.

## 3. Deployment & Infrastructure Decisions

- Reverse proxy / TLS termination: `TBD`
- Docker Compose & container orchestration: `TBD`
- Background job runner for periodic ML retraining & PDF generation: `TBD`
- MLflow tracking server hosting: `TBD`
