# Task 8 verification

Profile editing uses the existing owner-scoped profile API. Daily history and cycle history use pages of 12, with one extra row requested to determine whether to show Older. Summary dates default to the latest 31 calendar days and can span up to 366 days. The summary excludes unanswered values from the relevant denominators. The cycle overview is labeled separately as of today. Printing uses the browser. There is no permanent report archive, research export or clinician sharing.

## Local checks

- FastAPI passed 39 tests with 56 warnings. The frontend passed 38 tests, including delayed profile responses across account changes and onboarding progress.
- Chrome passed 15 integration and smoke tests using fictional fixtures and mocked services. The extended history test also passed separately with a 13-entry in-memory PDF spanning multiple pages. Coverage includes pagination, retry, reduced motion, mobile layout, theme changes, keyboard dismissal and focus return. These checks do not establish full accessibility compliance.
- Disposable PostgreSQL passed V2 setup, safeguards, calendar checks, row isolation, rollback, fixture preservation and reapplication. No hosted migration was needed.
- Production build and lint passed. Vite still flags the main bundle size.
- Local frontend and API health returned 200. Unauthenticated profile, daily log and cycle reads each returned 401.

## Hosted verification

Pending an interactive fictional-account session. Check profile persistence and restoration, read-only daily and cycle history, and summary retrieval. Record outcomes only. Do not run the destructive two-account seed script against the shared project.
