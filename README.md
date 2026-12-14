# EndoSense AI

**An Intelligent Endometriosis Assessment and Personalized Health Monitoring Platform with Clinician-in-the-Loop Learning**

> [!IMPORTANT]
> **Medical Disclaimer:** EndoSense AI is an educational, research, and personal health-tracking platform. It **does not** provide a confirmed medical diagnosis, medical advice, or treatment recommendations. All experimental machine learning outputs are intended solely to support personal symptom awareness and clinician-reviewed discussions. Always consult a qualified healthcare professional for diagnosis or clinical care.

---

## 1. Project Overview

**EndoSense AI** is a privacy-focused women's health monitoring platform designed to help individuals track daily menstrual and pelvic symptoms, visualize personal health trends, and optionally share structured summaries with healthcare professionals. Built by a three-member final-year engineering team, the platform combines:

- **Patient-facing personalized statistical monitoring** (cycle tracking, symptom trends, baseline deviations, and downloadable PDF health reports).
- **Experimental machine learning classification** with **Explainable AI (SHAP)** for research-grade endometriosis risk assessment.
- **Clinician-in-the-loop learning**, enabling qualified doctors to review opted-in cases, provide verified clinical feedback, and support controlled, periodic model retraining.

---

## 2. Problem Statement

Endometriosis affects millions of women worldwide, yet diagnosis is frequently delayed by **7 to 10 years** due to:

- Non-specific and overlapping symptoms (pelvic pain, fatigue, gastrointestinal distress, dysmenorrhea).
- Lack of structured, longitudinal symptom records during brief clinical consultations.
- Limited accessibility to early, non-invasive screening and personalized symptom analytics.
- Black-box predictive models in research that lack clinical interpretability, privacy safeguards, and clinician validation.

---

## 3. Proposed Solution

EndoSense AI addresses these gaps through a two-tier, privacy-first architecture:

1. **Personalized Health Monitoring (Patient-Facing):** A 30–60 second daily symptom check-in, menstrual cycle calendar, optional wearable data ingestion, and statistical trend monitoring—giving users clear, non-diagnostic insights into their own health patterns.
2. **Experimental ML & Clinician-in-the-Loop Pipeline (Research & Clinical Review):** An explainable machine learning engine (Scikit-learn, XGBoost, SHAP) strictly separated from patient-facing statistics, paired with a doctor portal where clinicians can review shared reports, submit verified feedback on eligible cases, and inform controlled periodic retraining.

---

## 4. Project Objectives

- Build a fast, low-friction daily symptom questionnaire (30–60 seconds) and menstrual cycle tracker.
- Implement a personalized statistical monitoring engine to detect personal symptom trends and cycle anomalies without making diagnostic claims.
- Develop and benchmark experimental ML models for endometriosis classification on verified research datasets, accompanied by SHAP-based feature explanations.
- Design role-based **Patient**, **Doctor**, and **Research** portals with explicit consent controls.
- Establish a clinician-in-the-loop feedback workflow for controlled, versioned model retraining using MLflow.
- Enforce strong privacy, security, and data-minimization practices suitable for sensitive health data.

---

## 5. Key Features

- **Patient Registration & Health Profile:** Secure onboarding with Argon2id password hashing and consent-managed health profiles.
- **30–60 Second Daily Questionnaire:** Streamlined logging of pain, bleeding, fatigue, mood, and lifestyle factors.
- **Menstrual Cycle Tracking:** Interactive cycle calendar, phase estimation, and regularity tracking.
- **Manual & Optional Wearable Data Collection:** Manual symptom entry with optional import of wearable metrics (e.g., heart rate, sleep, activity).
- **Personalized Statistical Monitoring:** Longitudinal charts, moving averages, and personal baseline comparisons (distinct from ML classification).
- **Experimental Endometriosis Classification:** Research-grade ML risk estimation using Scikit-learn and XGBoost.
- **Explainable AI (SHAP):** Transparent feature-contribution breakdowns for experimental model outputs.
- **Downloadable Health Reports:** Structured PDF summaries generated with ReportLab for personal records or doctor visits.
- **Patient & Doctor Portals:** Dedicated interfaces for patients and reviewing clinicians, plus a research view for model evaluation.
- **Optional Doctor Consultation & Clinician-Verified Feedback:** Patients may optionally share reports with a clinician, who can record verified clinical observations.
- **Controlled Periodic Model Retraining:** Governed retraining pipeline triggered only on eligible, consented, clinician-verified records with MLflow tracking.

---

## 6. System Architecture

The platform follows a modular, layered architecture separating the React frontend, FastAPI backend, PostgreSQL database, and ML/research pipeline.

```mermaid
flowchart TB
    subgraph Client["Frontend (React + TypeScript + Vite)"]
        UI_P["Patient Portal\n(Dashboard, Questionnaire, Calendar)"]
        UI_D["Doctor Portal\n(Consultations, Clinical Feedback)"]
        UI_R["Research Portal\n(Model Metrics, SHAP Views)"]
    end

    subgraph API["Backend (Python + FastAPI)"]
        AUTH["Auth & RBAC\n(Argon2id + JWT)"]
        STATS["Statistical Monitoring Engine\n(Personal Baselines & Trends)"]
        WEAR["Wearable Data Importer"]
        PDF["ReportLab PDF Generator"]
        FEEDBACK["Clinical Feedback & Retraining Gate"]
    end

    subgraph Data["Storage & Tracking"]
        DB[("PostgreSQL Database\n(Users, Symptoms, Cycles, Feedback)")]
        MLF["MLflow Registry & Artifacts"]
    end

    subgraph ML["ML & Explainability Engine"]
        PIPE["Preprocessing & Feature Engineering"]
        MODEL["Experimental Classifier\n(Scikit-learn / XGBoost)"]
        SHAP["Explainable AI (SHAP)"]
    end

    UI_P -->|HTTPS / Axios| AUTH
    UI_D -->|HTTPS / Axios| AUTH
    UI_R -->|HTTPS / Axios| AUTH

    AUTH --> STATS
    AUTH --> WEAR
    AUTH --> PDF
    AUTH --> FEEDBACK

    STATS <--> DB
    WEAR --> DB
    PDF --> DB
    FEEDBACK <--> DB

    DB -->|Consented / De-identified Data| PIPE
    PIPE --> MODEL
    MODEL --> SHAP
    MODEL <--> MLF
    FEEDBACK -->|Eligible Verified Records| PIPE
```

---

## 7. Complete Application Workflow

Patient-facing **statistical monitoring** is intentionally separated from **experimental disease classification** to ensure clarity, safety, and responsible communication.

```mermaid
flowchart LR
    A["1. Patient Registration\n& Health Profile"] --> B["2. Manual Symptoms (30–60s)\n& Optional Wearable Data"]
    B --> C["3. Secure Data Management\n(PostgreSQL + Consent Controls)"]

    C --> D1["4a. Personalized Statistical\nMonitoring Engine\n(Patient-Facing Trends)"]
    C --> D2["4b. Experimental Research\nML Engine\n(Non-Diagnostic Classification)"]

    D2 --> E["5. Explainable AI\n(SHAP Explanations)"]

    D1 --> F["6. Health Dashboard\n(Clear Separation of Stats vs. ML)"]
    E --> F

    F --> G["7. Downloadable\nHealth Report (PDF)"]
    G --> H["8. Optional Doctor\nConsultation"]
    H --> I["9. Eligible Clinical\nFeedback"]
    I --> J["10. Controlled Periodic\nModel Retraining"]
    J -.->|Versioned Update| D2
```

---

## 8. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React.js, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Axios |
| **Backend** | Python, FastAPI, SQLAlchemy, Pydantic, Alembic, Argon2id password hashing |
| **Database** | PostgreSQL (local PostgreSQL instance during development) |
| **Machine Learning** | Pandas, NumPy, Scikit-learn, XGBoost, SHAP, MLflow, Joblib |
| **Reporting & Testing** | ReportLab (PDF generation), Pytest |
| **DevOps & Research** | Git & GitHub, Docker (future deployment), Overleaf (IEEE research paper) |

---

## 9. Dataset Strategy

EndoSense AI follows a strict, provenance-first dataset policy:

- **No automatic downloading or merging:** External datasets are never downloaded or merged automatically.
- **Independent analysis first:** Each dataset is evaluated separately for schema, population characteristics, label definitions, and bias. Merging is only considered if compatibility is scientifically established.
- **Privacy & Git hygiene:** Raw and processed datasets are excluded from version control via `.gitignore`.

Planned datasets (documented in detail in [datasets/README.md](datasets/README.md)):
1. **CDC NHANES** — Retrospective endometriosis diagnosis-status classification research.
2. **GitHub EndoDetect** — Initial ML pipeline experimentation (data provenance requires verification).
3. **GitHub Endometriosis Clinical Dataset** — Initial technical testing (clinical provenance requires verification).
4. **KI EndoLIST** — Longitudinal symptom analysis (subject to access approval).
5. **mcPHASES** — Wearable and menstrual-health analytics (subject to access approval).

---

## 10. Project Folder Structure

```text
EndoSense-AI/
├── frontend/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── layouts/
│       ├── pages/
│       │   ├── auth/
│       │   ├── patient/
│       │   ├── doctor/
│       │   └── research/
│       ├── services/
│       ├── hooks/
│       └── types/
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routers/
│   │   ├── services/
│   │   ├── security/
│   │   └── utils/
│   ├── migrations/
│   └── tests/
├── ml/
│   ├── notebooks/
│   ├── src/
│   ├── configs/
│   ├── artifacts/          # Ignored by Git
│   └── tests/
├── datasets/
│   ├── raw/                # Ignored by Git
│   ├── processed/          # Ignored by Git
│   ├── sample/
│   └── README.md
├── research/
│   ├── literature_review/
│   ├── experiments/
│   └── ieee_paper/
├── docs/
│   ├── architecture.md
│   ├── database_schema.md
│   ├── api_contract.md
│   ├── questionnaire.md
│   └── privacy_design.md
├── tests/
├── README.md
├── .gitignore
└── .env.example
```

---

## 11. Team Responsibilities (Three-Member Team)

| Role | Responsibilities |
| :--- | :--- |
| **Member 1 — AI/ML Engineer** | Dataset verification and preprocessing, feature engineering, model training and evaluation, SHAP explanations, model versioning and retraining, ML research documentation. |
| **Member 2 — Frontend Developer** | React application architecture, patient registration and dashboard, daily 30–60s questionnaire, menstrual calendar, doctor portal, health report interface. |
| **Member 3 — Backend & Database Engineer** | FastAPI backend, PostgreSQL database design and migrations, authentication and authorization (Argon2id + RBAC), statistical monitoring engine, wearable data import, doctor feedback integration, privacy and security. |
| **All Three Members** | Integration testing, project documentation, and IEEE research paper preparation in Overleaf. |

---

## 12. Development Roadmap

- **Phase 1 — Repository & Architecture Setup (Current):** Folder structure, Git hygiene, documentation placeholders, and dataset strategy.
- **Phase 2 — Core Backend & Database:** PostgreSQL schema, Alembic migrations, Argon2id authentication, and patient/symptom APIs.
- **Phase 3 — Frontend MVP:** Patient registration, daily questionnaire, menstrual calendar, and statistical monitoring dashboard.
- **Phase 4 — ML & Explainability Pipeline:** Dataset verification, baseline models (Scikit-learn/XGBoost), SHAP integration, and MLflow tracking.
- **Phase 5 — Clinician-in-the-Loop & Reporting:** Doctor portal, ReportLab PDF export, clinical feedback capture, and controlled retraining workflow.
- **Phase 6 — Testing, Hardening & IEEE Paper:** End-to-end Pytest suites, security review, Dockerization, and IEEE manuscript finalization.

---

## 13. Privacy and Security Measures

- **Password Security:** Argon2id password hashing with secure random salts.
- **Access Control:** Role-based access control (Patient, Doctor, Research/Admin) with short-lived access tokens.
- **Data Minimization & Consent:** Explicit patient opt-in required before sharing reports with doctors or including de-identified records in research/retraining.
- **Secret & Data Hygiene:** Environment secrets managed via `.env` (never committed); raw datasets, processed datasets, private reports, backups, logs, and ML artifacts excluded via `.gitignore`.
- **Auditability:** Planned audit logging for sensitive health-data access and clinical feedback events (see [docs/privacy_design.md](docs/privacy_design.md)).

---

## 14. Medical Disclaimer

EndoSense AI is developed strictly as a final-year academic engineering and research project. **It is not a medical device and must not be used to diagnose, treat, cure, or prevent endometriosis or any other medical condition.** Statistical summaries reflect user-entered data only, and experimental ML predictions are research outputs that require clinical interpretation by a licensed healthcare provider.

---

## 15. Current Project Status

**Status:** `Initialized (Phase 1 — Documentation & Repository Structure)`

- Project folder structure, `.gitignore`, `.env.example`, and documentation placeholders are in place.
- Application code, database migrations, dependency installations, and ML model training have **not** started yet.
