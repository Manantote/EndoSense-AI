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

## Scope

- For frontend-only tasks, work in `frontend/`. Do not modify backend or machine-learning code.
