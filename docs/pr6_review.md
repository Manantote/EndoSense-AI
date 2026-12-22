# PR #6 Consolidated Review — Questionnaire Data Contract

**PR:** `https://github.com/Manantote/EndoSense-AI/pull/6` (`origin/docs/questionnaire-data-contract`, commit `8af40a4`)  
**Status:** Treated as **DRAFT / awaiting team approval** (live GitHub approval status could not be re-fetched over HTTPS in this environment due to TLS `SEC_E_UNTRUSTED_ROOT` / private repo).  
**Reviewed against:** `feature/endosense-database` (`f6c23a4`), `origin/feature/supabase-auth-integration` (`2abec95`), live Supabase project `hysjexmyiylncjcxyhoh`, and `frontend/src/`.

> **Note:** No GitHub comment has been posted. A concise draft comment is included at the bottom for approval before posting.

---

## 1. Key Findings & Mismatches vs. Implemented V2 DB / API Contract

| # | Area | PR #6 Draft (`8af40a4`) | V2 DB / FastAPI (`feature/endosense-database`) | Severity | Recommended Resolution |
| --- | --- | --- | --- | --- | --- |
| 1 | **Goal preference field** | `profiles.goal_preferences` array (`health_tracking`, `historical_assessment`, `both`) | `profiles.goal_preference` scalar (`'tracking' \| 'assessment' \| 'both'`) | **High** | **Adopt scalar `goal_preference` (`tracking`, `assessment`, `both`)** because `'both'` already represents selecting both options — avoids invalid states like `['health_tracking', 'both']`. Update PR #6 or decide before Stage B wiring. |
| 2 | **Family history JSON key** | `answers.family_history_reproductive_conditions` | `answers.family_history_reproductive` (`database_compatibility_audit.md`) | **Medium** | Pick **one** canonical key (`family_history_reproductive_conditions` or `family_history_reproductive`) and freeze it in `schema_version: "v1"`. |
| 3 | **Age / Date of Birth** | Open choice: `date_of_birth` vs age-band | Mutually exclusive `date_of_birth date null` OR `age_years smallint null` (`10..120`) | **High** | Keep mutually exclusive `date_of_birth` / `age_years` (never invent a DOB from an integer age; confirm age-band / minor policy with team). |
| 4 | **Height / Weight placement** | Open choice: `profiles` vs `questionnaires.answers` | Nullable `profiles.height_cm` (`90..240`) and `profiles.weight_kg` (`25..250`) | **Medium** | Confirm whether longitudinal snapshots also need to live in `questionnaires.answers` (recommended if BMI trends over time matter for research). |
| 5 | **Requiredness conflict** | Notes `OnboardingFlow.tsx` blocks on 8 fields (`validateBasic` L45–53, `validateMenstrual` L55–63) | DB allows nullable/optional fields; only `terms_privacy_accepted` and `goal_preference` are required at completion | **High** | Product + clinical review must confirm the minimum required fields and allow skipping optional health/menstrual fields (aligns with `docs/questionnaire.md`). |
| 6 | **Unsafe default values** | Flags `cycleLengthDays: '28'` and `flowLevel: 'Moderate'` | Backend/DB never invent `28` or `'moderate'`; empty stays `NULL` | **High** | Change `initialOnboardingData` (`frontend/src/types/onboarding.ts` L40–41) to `''` during Stage B integration. |
| 7 | **Daily bleeding vs. onboarding flow** | Flags mismatch: onboarding `Light/Moderate/Heavy` vs daily `None/Spotting/Light/Medium/Heavy` | DB uses `'none' \| 'spotting' \| 'light' \| 'moderate' \| 'heavy'`; API maps `'Medium' → 'moderate'` | **Medium** | Keep explicit UI→DB mapping in the API client & Pydantic schema; document that usual `flow` (`menstrual_cycles`) omits `'none'`. |
| 8 | **Daily fatigue type** | Flags prototype `Fatigue` categorical union vs baseline `smallint 0..10` | V2 preserves legacy `fatigue smallint null` AND adds canonical `fatigue_level text null` (`'none' \| 'mild' \| 'moderate' \| 'severe'`) | **Resolved in V2** | Confirm `'none' \| 'mild' \| 'moderate' \| 'severe'` is the approved v1 daily check-in scale. Never silently convert legacy 0–10 integers. |
| 9 | **Missing consent & goal screens** | Notes no consent or goal screen exists | `onboarding_drafts.current_step` supports 8 steps (`welcome`, `about`, `consent`, `basic`, `menstrual`, `health`, `goals`, `review`) | **High** | Add `consent` and `goals` screens in Stage B reusing Botanical Liquid Glass patterns. |
| 10 | **Unrendered TS field** | `familyHistoryDetail` in `onboarding.ts` L27 | Allowed as optional `answers.family_history_detail` | **Low** | Either render conditionally or remove after minimization review. |
| 11 | **Sensitive free text** | Flags `diagnosedConditionsDetail`, `takingMedicationsDetail` | Stored in `questionnaires.answers` (RLS owner-only, never logged) | **Medium** | Clinical/privacy owner should decide whether coded options replace free text and confirm retention/redaction rules before real data collection. |
| 12 | **Outdated implementation status** | States backend endpoints & V2 migration are not implemented | FastAPI backend (`backend/app/`) & V2 migration (`20261222073012_endosense_v2`) are now implemented & live-verified on dev project `hysjexmyiylncjcxyhoh` | **Info** | Update status notes after PR #6 is approved; keep decisions listed as pending until signed off. |

---

## 2. Decisions Required Before Stage B Frontend Integration

### Team / Backend / Frontend Decisions
1. **Approve canonical goal field:** `goal_preference` (`'tracking' | 'assessment' | 'both'`) vs `goal_preferences[]`.
2. **Approve exact JSON key name** for family history (`family_history_reproductive` vs `family_history_reproductive_conditions`).
3. **Approve minimum required onboarding fields** (allow skipping height/weight/menarche/last period/duration/regularity?).
4. **Approve privacy & terms copy/version** (`policy_version: "v1"`) and optional research consent wording.
5. **Confirm age/minor handling** (DOB vs `age_years` vs age band, minimum allowed age).

### Questions Requiring Manan's (ML / Research) Confirmation
1. Exact verified dataset(s), version, target definition, and compatible feature list for `basic_onboarding` and `historical_assessment`.
2. Whether `usual_period_duration_category` (`1-2 days`, `3-4 days`, `5 days`, `6-7 days`, `8+ days`) is usable as categorical or needs exact days.
3. Whether `height_cm` / `weight_kg` should be snapshotted inside `questionnaires.answers` at submission time in addition to `profiles`.
4. Exact definition, recall period, and controlled options for `historical_assessment` (separate from onboarding).
5. Which fields risk **target leakage** (e.g., `has_diagnosed_condition` and `diagnosed_conditions_detail` must NOT be used as input features for predicting an existing diagnosis!).

---

## 3. File & Line References Inspected
- `origin/docs/questionnaire-data-contract:docs/questionnaire_data_contract.md` (lines 1–73)
- `frontend/src/types/onboarding.ts` (lines 1–58; defaults L40–41, `familyHistoryDetail` L27)
- `frontend/src/types/health.ts` (lines 1–12)
- `frontend/src/pages/onboarding/OnboardingFlow.tsx` (lines 45–63)
- `frontend/src/services/onboardingStorage.ts` (lines 1–51)
- `frontend/src/pages/patient/Dashboard.tsx` (lines 1–51)
- `supabase/migrations/20261221000100_endosense_v2.sql` (lines 1–735)

---

## 4. Draft GitHub PR #6 Comment (NOT Posted — Pending Approval)

> Thanks for putting together this thorough audit in PR #6! I reviewed it from both the frontend and backend/database perspectives against `feature/endosense-database` and `origin/feature/supabase-auth-integration`. A few items we should align on before merging and wiring Stage B:
>
> 1. **Goal preference shape:** PR #6 proposes `goal_preferences` array (`health_tracking`, `historical_assessment`, `both`), while our V2 DB & API implement scalar `goal_preference` (`tracking`, `assessment`, `both`). Scalar avoids contradictory combinations like `['health_tracking', 'both']` — please confirm.
> 2. **Family history JSON key:** Align on either `family_history_reproductive_conditions` (PR #6) or `family_history_reproductive` (V2 compatibility audit).
> 3. **Requiredness vs. skippability:** `OnboardingFlow.tsx` currently blocks on 8 fields and defaults `cycleLengthDays: '28'` and `flowLevel: 'Moderate'`. We should finalize the minimum required fields and clear those defaults when connecting the frontend.
> 4. **Age/DOB & height/weight:** V2 uses mutually exclusive `date_of_birth` or `age_years` (`10..120`) and nullable `profiles.height_cm`/`weight_kg` (preserving `NULL` = skipped). Let us know if research also needs point-in-time height/weight snapshots in `questionnaires.answers`.
> 5. **ML/Clinical sign-off (Manan):** Please confirm the verified dataset mapping, `historical_assessment` questions/recall window, and target-leakage exclusions (especially `has_diagnosed_condition` / `diagnosed_conditions_detail`).
>
> Note: We've verified the V2 additive migration (`fatigue_level` + preserved legacy `fatigue`, nullable `pelvic_pain`, append-only `consent_records`, atomic `complete_onboarding` RPC) and FastAPI backend in dev, and will hold off wiring the frontend to these endpoints until we sign off on the items above.
