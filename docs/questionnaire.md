# Questionnaire architecture

See the [implemented V2 data contract](questionnaire_data_contract.md) for exact versions, conditional fields, skip semantics and API boundaries. Basic onboarding and daily tracking are active. The historical questionnaire is a disabled preview. The design below includes proposals that still need team and clinician review.

## 1. Basic onboarding questionnaire

Collect only information needed to personalize tracking: basic patient information, menstrual and relevant medical history, plus optional questions. The account is already authenticated and email verified. Save each completed step and current step against that user's profile/server record so returning users resume; do not store health answers in `localStorage` or `sessionStorage`. Empty/declined answers remain null or omitted with explicit unanswered state. Preserve definitions and timestamps for reuse. Do not require all optional profile or medical fields to proceed.

## 2. Daily symptom check-in (30–60 seconds)

Use quick controls for a small clinician-reviewed set of daily symptom and impact measures, such as pain intensity, bleeding status, fatigue, and optional associated symptoms. Keep daily answers separate from historical assessment. One record per patient and local date; editing that day updates the same record. A skipped answer stays null. Do not assume a 28-day cycle, moderate flow, absence of symptoms or any other default health value. Optional wearable data is separately sourced and labeled.

## 3. Detailed historical symptom assessment

Offer a longer, explicitly optional assessment of symptom history, timing, impact, prior clinical evaluation and other approved domains. It supports a descriptive patient summary; until validation, it does not generate patient-facing ML diagnosis or clinically reliable risk. State coverage/time period and uncertainty clearly. It must be possible to assess symptoms immediately without 30 days of tracking.

## Reuse, versions and compatibility

Persist `kind`, `questionnaire_version`, `schema_version`, stable question IDs, answer type/unit, relevant time period, `user_id`, created/submitted times and skipped/unanswered state. Reuse an existing answer only when question definition, units, population meaning and reference period all match; otherwise ask again or mark unavailable. A changed meaning requires a new question/schema version. Optional items can be skipped. Validate payloads against the selected version.

Research feature extraction has a separate explicit mapping to verified training dataset fields. A question that sounds similar is not automatically compatible: align definitions, coding, units, time windows, missingness, population and label provenance. Keep datasets independent unless a documented scientific compatibility review supports combination. Clinicians review patient-facing wording and clinical mappings. Urgent medical guidance is separately reviewed and never gated on questionnaire completion or ML.
