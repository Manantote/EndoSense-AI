# Privacy and Security Design

> **Status:** Draft Placeholder — Detailed threat model, retention schedules, and compliance checklists are `TBD`.

## Purpose

This document outlines the privacy-by-design and security architecture of **EndoSense AI**, given the high sensitivity of menstrual, reproductive, and clinical health data.

## 1. Authentication & Access Control

- **Password Hashing:** Argon2id (parameters `TBD`).
- **Session / Token Management:** Short-lived access tokens (`ACCESS_TOKEN_EXPIRE_MINUTES=30` in `.env.example`); refresh token strategy `TBD`.
- **Role-Based Access Control (RBAC):** Strict separation between `patient`, `doctor`, and `researcher` capabilities.

## 2. Consent & Data Minimization

- **Explicit Opt-In:** Patients explicitly control whether their reports are shared with a clinician and whether de-identified data may be used for research/retraining.
- **De-identification for ML:** Direct identifiers must be stripped before data enters the ML training or evaluation pipeline. Exact de-identification protocol: `TBD`.
- **Non-Diagnostic Guardrails:** UI and PDF reports must clearly separate personal statistical trends from experimental ML outputs and include medical disclaimers.

## 3. Data Protection & Repository Hygiene

- **In-Transit & At-Rest Encryption:** TLS in production (`TBD`); database/volume encryption at rest (`TBD`).
- **Git & Artifact Exclusion:** `.env`, raw/processed datasets, private reports, backups, logs, keys, and ML artifacts are excluded via `.gitignore`.
- **Audit Logging:** Planned logging of sensitive record access and clinical feedback actions (`TBD`).
