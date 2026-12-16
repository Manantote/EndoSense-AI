# Frontend design system and page structure

**Status:** Preserve and extend the existing implementation. No frontend code is changed by this proposal.

## Preserve the existing visual language

The current patient dashboard already establishes Botanical Glass: green ambient blurred backgrounds, frosted glass cards, botanical illustration, light/dark/system theme preference, Manrope and Inter typography, motion with reduced-motion support, Recharts visualizations, responsive sidebar/mobile navigation, and Kokonut UI components. Reuse `GlassCard`, the existing navigation, check-in/report dialogs, theme provider and onboarding layout/steps. Keep existing composition and visual behavior as shared shell/components; add screens by using those patterns and existing design tokens. Continue keyboard-accessible controls and readable contrast.

The existing source shows a Botanical Glass dashboard and Kokonut UI components. The repository does not identify a separate Taste Skill package or provide attribution metadata for every component; preserve any applicable licenses and review component provenance during implementation. Existing animation uses reduced-motion support; new interactions should follow that pattern.

## Proposed page structure

| Route/screen | Purpose | Reuse |
| --- | --- | --- |
| `/` | Welcome and explanation | Existing `WelcomeStep`, `OnboardingLayout` |
| `/auth/sign-up`, `/auth/sign-in`, `/auth/recovery`, `/auth/verify` | Supabase Auth flows | Existing typography, buttons, ambient background and glass surfaces |
| `/onboarding/consent` | Privacy terms plus independent optional research consent | Onboarding layout, glass form patterns |
| `/onboarding/basic` | Basic patient details | Existing `BasicInfoStep` |
| `/onboarding/history` | Menstrual and medical history | Existing `MenstrualHistoryStep`, `HealthQuestionsStep` |
| `/onboarding/goals` | Track My Health / Assess My Symptoms / Track and Assess; editable later | Existing card/selection patterns |
| `/dashboard` | One personalized dashboard with goal-dependent modules | Existing patient `Dashboard`, navigation, Recharts, Kokonut cards |
| `/check-in` or dashboard dialog | Brief daily check-in | Existing `CheckInDialog` |
| `/assessment` | Optional detailed retrospective assessment and descriptive summary | Existing glass card and dialog patterns |
| `/reports` | Generate/download and manage patient-authorized report sharing | Existing `ReportDialog` pending real backend integration |

The table is a planned structure. Existing actual route wiring should be inspected before implementation; current main has a seven-screen onboarding sequence but no auth pages.

## Functional boundaries

Use the same signed-in account for all goals. Dashboard modules are conditional presentation, not separate applications or permissions. Patients can change goal preferences. Tracking works without a detailed assessment, and assessment is available without 30 days of tracking. Returning users load server-side progress and route to the saved step or dashboard. Sensitive form values and tokens must not be placed in browser local/session storage. Keep fictional mock data isolated and clearly identified until API integration replaces it.
