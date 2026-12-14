# EndoSense AI — Dataset Strategy

This directory stores dataset documentation and small non-sensitive sample schemas. **Raw datasets (`datasets/raw/`) and processed datasets (`datasets/processed/`) are excluded from Git** to protect data privacy, licensing terms, and repository size.

## Core Principles

1. **No Automatic Downloading or Merging:** Datasets must never be downloaded or merged automatically by scripts without explicit review.
2. **Independent Analysis First:** Every dataset must be explored, cleaned, and benchmarked **separately** to understand its population, feature definitions, missingness, and label criteria.
3. **Scientific Compatibility Before Merging:** Datasets may only be combined if clinical definitions, measurement units, and cohort compatibility are scientifically established and documented.
4. **Provenance Verification:** Publicly shared repositories without peer-reviewed clinical documentation must be treated as unverified and restricted to technical pipeline testing until provenance is confirmed.

---

## Candidate Datasets

| Dataset | Intended Purpose | Provenance & Access Status | Notes |
| :--- | :--- | :--- | :--- |
| **CDC NHANES** | Retrospective endometriosis diagnosis-status classification research | Publicly available (CDC); requires careful survey-weight and variable-harmonization review | Useful for population-level cross-sectional baseline experiments |
| **GitHub EndoDetect** | Initial ML pipeline experimentation | **Data provenance requires verification** | Use only for prototyping code and pipeline structure until origin and labeling methodology are verified |
| **GitHub Endometriosis Clinical Dataset** | Initial technical testing | **Clinical provenance requires verification** | Use only for technical schema/pipeline tests; do not make clinical claims from unverified sources |
| **KI EndoLIST** | Longitudinal symptom analysis | **Subject to access approval** | Requires formal data access request and ethics/usage compliance |
| **mcPHASES** | Wearable and menstrual-health analytics | **Subject to access approval** | Requires formal access approval; relevant for multimodal wearable + cycle feature research |

---

## Folder Conventions

- `datasets/raw/` — Original, immutable dataset files (Git-ignored).
- `datasets/processed/` — Cleaned, feature-engineered, or split datasets (Git-ignored).
- `datasets/sample/` — Small, synthetic or non-sensitive schema examples for testing and documentation only.
