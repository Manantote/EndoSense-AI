# Patient workflow

**Current behavior** - Setup resumes from saved checkpoints. Completed accounts go to the dashboard. Tracking works independently of research consent and assessment. The assessment goal places a disabled history questionnaire preview before tracking. The combined goal shows the preview after tracking. Tracking alone hides it.

The diagram and future assessment steps below describe the target experience. Historical questions, scoring and inference remain pending.

```mermaid
flowchart TD
  Welcome[Welcome] --> Auth[Create account or sign in]
  Auth --> Verify[Verify email with Supabase]
  Verify --> Consent[Privacy agreement and optional research choice]
  Consent --> Basic[Basic patient information]
  Basic --> History[Menstrual and medical history]
  History --> Goals[Choose tracking goals]
  Goals --> Dashboard[Personalized dynamic dashboard]
  Auth --> Returning{Returning user}
  Returning -->|Incomplete setup| Resume[Resume saved onboarding]
  Returning -->|Complete setup| Dashboard
  Resume --> Consent
```

## New user journey

1. Welcome page explains personal tracking and limitations.
2. Create an account or sign in using Supabase Auth.
3. New accounts complete Supabase email verification; returning verified users continue according to saved state.
4. Accept the privacy agreement to use the service. Research participation is a separate optional choice and is not required for ordinary use.
5. Enter basic patient information. Optional questions can be skipped.
6. Enter menstrual and relevant medical history; unknown values remain unknown.
7. Choose one or more goals in a single patient account: **Track My Health**, **Assess My Symptoms**, or **Track and Assess**. These preferences may be changed later.
8. Continue to one dynamic dashboard whose modules respond to the chosen goals.

Regular tracking never requires a detailed assessment. A patient can request a descriptive symptom assessment immediately without first accumulating 30 days of tracking. The application does not present an unvalidated classifier result as diagnosis or reliable clinical risk. Urgent medical guidance is available independently of ML.

## Returning user journey

After authentication, load the patient's server-side onboarding checkpoint and saved answers. Resume at the next incomplete step, or route a complete patient to the personalized dashboard. Do not store sensitive onboarding answers or completion state in browser local/session storage. On goal changes, update preferences for the same authenticated user; do not create another account or dashboard.

## Dashboard modules

Keep the existing patient dashboard as the single shell. Depending on preferences, show daily check-in and symptom trends, cycle/history views, descriptive symptom assessment, reports, and optional clinician-sharing controls. Goal selection controls visibility and navigation; it does not imply separate identity, storage or authorization scopes. Preserve current Botanical Glass cards, navigation, charts and theme behavior.

## Existing versus planned

Existing prototype: welcome/about/basic information/menstrual history/health questions/review/complete onboarding steps and a Botanical Glass dashboard with fictional data, check-in/report dialogs and local theme choice. Planned: account creation/sign-in/email verification, consent persistence, server-backed progress, goal selection, resumable routing, dynamic modules, API persistence and actual report/clinician workflows. Current onboarding local storage is prototype-only and must be removed for health information before real data entry.
