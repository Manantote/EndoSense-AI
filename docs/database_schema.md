# Database Schema

> **Status:** Draft Placeholder — Exact table columns, types, indexes, and constraints are `TBD`.

## Purpose

This document will define the relational PostgreSQL schema managed via SQLAlchemy models and Alembic migrations (`backend/app/models/` and `backend/migrations/`).

## Planned Core Entities

- **Users & Authentication:** Account credentials (Argon2id password hashes), roles (`patient`, `doctor`, `researcher`), and consent flags. Exact columns: `TBD`.
- **Patient Health Profiles:** Baseline demographic and reproductive health context (non-identifying where applicable). Exact columns: `TBD`.
- **Menstrual Cycle Logs:** Cycle start/end dates, flow intensity, and phase metadata. Exact columns: `TBD`.
- **Daily Symptom Logs:** 30–60 second questionnaire responses (pain scores, fatigue, GI/urinary symptoms, mood). Exact columns: `TBD`.
- **Wearable Metrics:** Optional imported physiological metrics (e.g., heart rate, sleep duration, activity). Exact schema and source mapping: `TBD`.
- **Statistical Summaries:** Cached or computed personal baseline and trend metrics. Exact storage strategy: `TBD`.
- **Experimental ML Assessments & SHAP Outputs:** Model version reference, experimental risk score, and feature attributions. Exact columns: `TBD`.
- **Doctor Consultations & Clinical Feedback:** Shared report references, clinician verification status, and retraining eligibility flags. Exact columns: `TBD`.
- **Audit Logs:** Access and modification trail for sensitive health records. Exact columns: `TBD`.

## Migration & Backup Strategy

- Alembic migration conventions: `TBD`
- Local development seeding & backup policy: `TBD`
