# EndoSense AI project instructions

## Frontend design and components

- Use the installed Taste Skill for frontend visual design and refinement.
- Before implementing animated or interactive UI, check the official Kokonut UI catalog and MCP server for a suitable component.
- Install Kokonut UI components through the configured shadcn registry with `npx shadcn@latest add @kokonutui/<name>`.
- Preserve copyright, license, and attribution notices in third-party component files.
- Use Botanical Glass as the permanent visual direction. Support light and dark themes.
- Define reusable design tokens for color, type, spacing, radii, and surfaces. Prefer tokens over one-off component values.
- Respect `prefers-reduced-motion` and provide readable, keyboard-accessible controls.

## Patient-facing content and privacy

- Keep patient-facing medical information accurate, plain-language, and readable. Do not present experimental outputs as a confirmed diagnosis or treatment recommendation.
- Use fictional data only during frontend development. Never use real patient records in examples, screenshots, tests, or seed data.
- Never expose private health information, access tokens, passwords, API keys, or other credentials in frontend code, logs, or browser output.
- Supabase Auth is the proposed single identity system; do not introduce a second password authentication system. FastAPI must validate Supabase identity and enforce patient-level authorization.
- Never persist health data or onboarding health answers in browser `localStorage` or `sessionStorage`. Existing prototype storage must be replaced before real health data is collected.
- Use fictional accounts and health information only. Hosted Supabase stores data in the cloud.
- Keep research consent independent of ordinary application use and clinician report sharing. Missing health values remain unknown; never invent wearable measurements or default cycle/bleeding answers.
- Keep personalized statistical monitoring separate from experimental questionnaire classification. Patient-facing assessment remains descriptive until appropriate validation; urgent guidance is independent of ML.

## Scope

- For frontend-only tasks, work in `frontend/`. Do not modify backend or machine-learning code.

## Architecture documentation

- The architecture, schema and API documents describe proposed target behavior; clearly label pending team decisions and distinguish it from implemented code.
- Do not apply migrations during documentation work. Preserve existing migrations and prepare additive changes only after schema review.
- Preserve the existing Botanical Glass dashboard and onboarding components when adding future functionality.
- See `docs/patient_workflow.md`, `docs/database_schema.md`, `docs/api_contract.md`, `docs/questionnaire.md`, `docs/privacy_design.md`, `docs/frontend_design_system.md`, and `docs/development_roadmap.md`.

## Botanical Liquid Glass Authentication

For authentication design, follow this resource priority:

1. Existing approved EndoSense Botanical Glass identity.
2. User-provided visual and video references.
3. Taste Skill when available.
4. UI UX Pro Max when available.
5. Kokonut UI registry and existing components.
6. Motion, SVG and CSS.

The next milestone is **Botanical Liquid Glass Authentication**. Use premium frosted-glass cards, emerald and sage ambient lighting, floating glossy spheres, a cinematic first-visit brand reveal, organic reversible liquid-wave transitions between login and signup, a submit button that contracts into a circular loader, and a checkmark only after confirmed authentication success. Follow with a glass-card flip, personalized welcome, restrained celebratory particles and a smooth transition into existing onboarding or dashboard. Support light, dark and system themes, responsive desktop and mobile layouts, Manrope and Inter typography, and accessible reduced-motion alternatives. Preserve existing dashboard and onboarding design. Third-party tools must not override this identity. Do not claim success animations before authentication confirms success.
