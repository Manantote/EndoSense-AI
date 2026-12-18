# Botanical Liquid Glass Authentication — Motion Design

**Status:** The Botanical Liquid Glass interface was introduced on `feature/patient-auth`. Supabase Auth integration is implemented on `feature/supabase-auth-integration`; see the latest milestone section below. The dated UI review sections describe the interface-only phase before that integration. Development preview success remains fictional, creates no session, and never unlocks protected routes.

## References and design direction

Available references in `/Volumes/T7/Edusense-AI/design-references/`: `glass-login-reference.webp`, `snapgram.io_tmaux18j2ttq.mp4`, and `snapgram.io_Dg3UuhI3Wh.mp4`. Both videos were inspected at 10 fps using timestamped contact sheets with FFmpeg 9.1. The liquid reference holds a split sign-in view, expands a broad opaque lime-green organic panel across the form, changes content under full coverage, then retracts the wave to reveal the reversed layout. The glass-login reference shows a persistent loading button, a drawn check, a complete card rotation, and a restrained personalized welcome. Contact sheets are in `/private/tmp/endo-auth-reference-frames/`. Do not copy reference branding or signature artwork.

## Current implementation and motion review — 2026-12-16

`frontend/src/pages/auth/AuthenticationExperience.tsx` now uses GSAP timelines for the entrance, the same-topology SVG liquid wave, the button stages, and the full-card 3D flip. Motion remains responsible for existing form/brand elements and reduced-motion detection; no element's transform is shared between Motion and GSAP. `gsap.context()` scopes and reverts the intro and success effects; the master wave timeline is killed on unmount. The liquid sweep takes 430 ms to cover, pauses for 20 ms beneath the opaque mask while layout changes, then takes 580 ms to uncover (1.03 s total). The shell height is locked during full cover and eases to the incoming form height with the uncover phase. The intro is 1.02 s after a 160 ms lead-in and runs once per session. The button contracts over 400 ms; its clearly labeled preview request is a controlled 850 ms; the check reveal is 380 ms; the whole-card flip is 860 ms; the isolated next-screen preview enters over 450 ms. Reduced motion bypasses the wave and entrance, sets the rear face directly, and stops ambient drift and particles.

Previous source causes: the old wave was a translucent CSS highlight rather than an opaque mask; the form route changed independently of it; signup only reordered the art grid cell; the success view was not a rotating two-face card; and the old screenshot assertions captured the intro overlay or loading phase. During repair, a legacy CSS sweep was also found translating the SVG element offscreen while GSAP animated its path; the old transform, clip and background are now explicitly cleared so the SVG path has one animation owner. The current capture tests wait for entrance and completed flip, and collect intermediate wave/button/flip screenshots plus separate WebM recordings. Chromium's recorder produced 25 fps in this environment (60 fps was not exposed). Mobile uses a top-to-bottom SVG boundary sweep; the card grows naturally and can scroll.

The development demo is explicitly fictional. It can show failure recovery, a success check, a welcome flip and an isolated fictional next screen. It does not submit credentials, create an account/session, or route into patient data. Production authentication, server-authorized onboarding destination, responsive callback handling, and password reset/verification remain unimplemented pending Supabase configuration and integration.

## Final layout and replay refinement — 2026-12-16

Chromium measurements identified the desktop defect: at 1440×900, sign-in was 664 px high while registration grew the shell to 945 px and the document to 1098 px. The desktop shell is now a shared 720 px for both modes on normal-height desktop viewports, and the taller registration panel fits its content without clipping. Measured registration remains naturally tall at 390×844 (953 px) and 360×800; those layouts scroll rather than compress fields or hide content. A 1024×720 reduced effective viewport also remains scrollable, which approximates a zoomed desktop layout. At 1440×900 and 768×1024 the page stays within the viewport; the 1280×800 page may scroll vertically to preserve natural page spacing.

The account eyebrow and repeated helper copy were removed; the registration title is now concise. Form gaps, heading spacing, desktop panel padding and input height were reduced moderately while preserving visible labels, 46 px inputs, privacy acknowledgement, password confirmation and the research-consent separation. The authentication setup notice now states plainly that sign-in is disconnected and nothing is sent. The glass form surface keeps a translucent botanical tint and a more visible reflective edge.

Light and dark \`:autofill\` and \`:-webkit-autofill\` rules mask the browser's default yellow fill with theme-specific sage/emerald colors, preserve text and caret colors, and retain a visible focus ring. Email and password \`autocomplete\` values remain enabled. The browser suite verifies the selectors, theme tokens and autocomplete declarations without triggering or capturing any saved real credentials.

Development-only preview controls now sit outside the form card so they do not change the shared shell height. “Play success sequence” runs a controlled fictional response with a configurable fictional welcome name, without requiring credentials; “Replay success preview” repeats it from the welcome card. The check state remains present long enough to be read under reduced motion, with movement and stroke animation suppressed as requested. This preview never creates a session or unlocks a patient route.

The updated Chromium suite covers 1440×900, 1280×800, 768×1024, 390×844 and 360×800, plus a 1024×720 zoom-equivalent viewport. It confirms stable 720 px desktop geometry and form fit, natural scrolling on smaller views, preserved mobile scroll position during mode changes, theme-specific autofill rules, reduced motion and credential-free success replay. Browser recordings were refreshed at 25 fps; 60 fps recording is unavailable in this environment.

Use the approved Botanical Glass palette (forest, emerald, jade, sage, mint, restrained dusty rose), Manrope headings, Inter interface copy, soft green ambient light, and frosted surfaces. Skills guide craft and accessibility but do not override this identity. UI UX Pro Max search guidance emphasizes contrast, keyboard access, visible focus, reduced motion and careful blur use. Keep familiar navigation and language; authentication is a focused task, not a dashboard redesign.

## Layout and choreography

**Desktop:** centered two-panel glass shell. The left panel carries the EndoSense brand and quiet botanical/orb artwork; the right panel contains the active form. Use a custom SVG curved boundary between panels. On Create account, expand the art panel, sweep an organic wave across the shell, take the login form out behind it and bring registration in on the left; settle with artwork on the right. Sign in reverses the path. Keep form fields and button geometry stable and legible during transition.

**Mobile:** one-column glass card with compact brand header and artwork reduced to ambient decoration. Use a clipped SVG wave that travels vertically or diagonally without covering controls. Keep both forms scrollable, preserve focus, avoid fixed-height clipping, and ensure the primary action remains reachable above mobile browser chrome.

**Initial visit:** 1–1.5 second logo stroke/mark reveal, wordmark fade, green illumination expansion, slow orb drift, card reveal and a short stagger of form elements. Store only a session-level `introSeen` presentation flag; never put credentials or health data in browser storage. Skip or reduce the sequence under `prefers-reduced-motion`.

**Submit/success:** idle button contracts to a circular progress indicator while the actual Supabase request is pending. Failure returns to an announced error state and restores the form. Only confirmed authentication success transforms the loader to a checkmark; then flip/reveal a personalized welcome, use restrained mint/sage particles, and navigate according to verified auth plus server-side onboarding status. Never use a timer to fake request completion.

Suggested transition ranges: intro 1000–1500 ms; form wave 500–700 ms; button contraction 180–260 ms; request indicator duration equals request; success check 250–350 ms; welcome flip 450–650 ms; route transition 250–400 ms. These are initial tuning targets, not delays on authentication.

## State machine

`idle → switchingForm → idle`; `idle → validating → submitting`; validation failure returns to `idle` with field errors and focus on the first invalid field. `submitting → authFailed → idle` on rejected request. `submitting → authSucceeded → welcome → navigating`. Disable duplicate submissions while pending; form-switch controls are unavailable during submission. Rapid direction changes settle to the last requested form without stale callbacks. Preserve non-secret form values where appropriate, but clear password fields on form changes, failures where policy requires, success, unmount and logout. Keep focus within the active form, announce loading/errors/success, and return focus predictably after the wave transition.

Reduced motion uses immediate form swaps, no flip/orb drift/particles, and a static status icon with text. All controls work by keyboard; wave artwork is decorative and hidden from assistive technology. Meet WCAG text contrast, visible focus, labels, error association and touch target sizing in both themes.

## Proposed component and route structure

The current preview is composed in `frontend/src/pages/auth/AuthenticationExperience.tsx`. A future refactor may split it into focused auth components after Supabase behavior is integrated; do not duplicate the existing page as part of animation tuning.

Add lazy route boundaries for `/auth/sign-in`, `/auth/sign-up`, `/auth/recovery`, and `/auth/verify`; protect dashboard routes with actual Supabase session state and server authorization. Existing `App.tsx` currently routes directly to dashboard and onboarding; its root uses a local completion marker, and direct dashboard access is not protected. Replace that behavior as part of auth integration, never treat local storage as authorization. Load auth before chart-heavy dashboard modules; lazy-load dashboard, onboarding and chart/reports chunks with route-level `React.lazy`/`Suspense`.

## Existing reusable implementation

- Botanical Glass theme tokens and light/dark/system provider: `frontend/src/index.css`, `frontend/src/providers/ThemeProvider.tsx`.
- Existing glass card: `frontend/src/components/ui/GlassCard.tsx`.
- Existing shared button: `frontend/src/components/ui/button.tsx`.
- Existing onboarding shell and step patterns: `frontend/src/components/onboarding/`.
- Existing motion and reduced-motion usage: `frontend/src/pages/patient/Dashboard.tsx` and Kokonut `smooth-drawer.tsx`.
- Kokonut registry and installed components: `frontend/components.json`, `frontend/src/components/kokonutui/` (Smooth Drawer, Smooth Tab, Save Status, Metric Card, Liquid Slider, Empty State, Apple Activity Card). Reuse only when semantically suitable; none replaces an accessible auth form or custom wave.
- Current stack includes React, TypeScript, Vite, Tailwind, Motion, GSAP, Lucide, React Router, shadcn and Recharts. GSAP is used only for coordinated SVG/card/entrance timelines; Motion remains available for independent interface transitions.

## Authentication and privacy prerequisites

Architecture uses Supabase Auth for signup, verification, sign-in and recovery; hosted Supabase data plus FastAPI token validation and patient-level authorization remain separate integration work. Keep credentials out of source and browser logs. The preview remains explicitly development-only and cannot access protected routes.

The onboarding prototype currently stores health drafts in `sessionStorage` and a completion flag in `localStorage`, and submit is simulated. Replace before collecting real health data; neither marker is an authorization source. No migrations or backend work is part of this plan.

## Performance and acceptance criteria

Animate transform/opacity and SVG path/clip geometry; avoid continuous backdrop-filter animation, large blurs, WebGL and per-frame layout. Keep orbs slow and low contrast; pause offscreen. Respect reduced motion. Lazy-load auth/dashboard/onboarding routes so sign-in does not eagerly load Recharts. Measure production chunk sizes after implementation and verify no visual regressions in current dashboard/onboarding.

Accept when login/signup transitions work in both directions on desktop and mobile; focus and values remain coherent; password values never survive transitions; loading reflects a real request; success appears only after confirmed auth; failures are announced and recoverable; routes require an actual session; light/dark/system, keyboard, contrast and reduced-motion checks pass; and the existing dashboard/onboarding remain visually intact.

## Supabase integration milestone — 2026-12-19

**Status:** Implemented on `feature/supabase-auth-integration`. The existing page now uses `supabase.auth.signUp`, `signInWithPassword`, `resend`, `resetPasswordForEmail`, and `updateUser`. Registration stores only `preferred_name` in Auth user metadata. A signup response without a session routes to the verification state; only a sign-in response containing both a user and session starts the authenticated checkmark and card flip. Supabase's configured URL handling consumes the callback once; the app does not separately exchange the callback code.

`AuthProvider` restores the SDK-managed session, subscribes to auth changes, and signs out through Supabase. Protected `/onboarding` and `/dashboard` routes wait for session initialization and redirect anonymous users to sign-in. Account changes and logout clear prototype onboarding storage keys. Both protected paths currently show a safe setup placeholder because the finalized patient schema and server-backed onboarding workflow are pending. The client guard does not replace RLS or backend authorization.

The exact redirect URLs are formed from the current browser origin. With Vite's default local origin, configure these in the Supabase redirect allowlist before using email flows:

- `http://localhost:5173/auth/callback`
- `http://localhost:5173/auth/reset-password`

The Supabase owner must confirm the allowed development and production origins. Email templates, project region, RLS policies, FastAPI token validation and patient-level authorization remain separate configuration or implementation dependencies. No migration or remote setting was changed in this milestone.

The user reports completing manual live authentication testing with the shared project. This report is user-provided and was not independently reproduced here. Typecheck, lint, unit tests and browser tests passed with mocked responses; automated tests do not create accounts or send verification emails. Use fictional profiles and a controlled test inbox for any further manual checks.
