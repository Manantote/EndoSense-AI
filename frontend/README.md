# EndoSense AI frontend

React, TypeScript and Vite foundation for the EndoSense AI patient experience.

## Development

Use Node.js 22 or newer. From frontend, copy .env.example to .env.local if needed. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the fictional test project and VITE_API_BASE_URL for local FastAPI as shown in the example. Only use publishable values in Vite. Start the backend before signing in.

```sh
npm install
npm run dev
```

## Checks

```sh
npm run build
npm run lint
npm run typecheck
npm test
npm run test:browser
```

Install Chromium with `npx playwright install chromium` before running browser tests. Playwright mocks authentication and patient responses, including first setup, returning sessions and the historical assessment preview. [Hosted read verification](../docs/task9_integration.md) runs separately.
