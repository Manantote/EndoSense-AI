# Task 9 integration verification

Baseline `7af017f` on `feature/patient-experience-finalization`. All test data is fictional.

| Check | Current run | Scope |
| --- | --- | --- |
| FastAPI | 39 passed, 56 warnings | Simulated persistence |
| Frontend | 38 passed | Vitest with one worker |
| Browser | 15 passed | Chrome auth integration and smoke suites, mocked services. Chart sizing warnings during print media emulation. |
| Build and lint | Passed | Vite flagged the main bundle size |
| SQL | Passed | Disposable PGlite with test roles. V2, safeguards, calendar, grants, RLS, atomicity, replay, rollback and reapplication. |
| Anonymous | Passed | Local FastAPI health 200. All nine protected GET routes tested returned 401. |
| Authenticated | Passed | Distinct Supabase identities matched FastAPI and profile ownership. Both accounts had completed onboarding, no outstanding draft, and consistent consent status flags. Both test sessions signed out successfully. |

## Hosted results

All 18 cross-account queries returned zero visible rows. Both accounts had readable profiles, submission receipts, questionnaires, cycle records and consent records. Only A had daily logs, so B's inability to read A's logs had positive evidence in one direction. Neither account had drafts, screening results or wearable rows. Seven account-table combinations therefore lacked a positive fixture. Empty results alone cannot demonstrate isolation for populated rows.

Daily log, cycle, consent and wearable API list checks passed for each account. The runner verified that returned IDs belonged to the corresponding owner in PostgREST, or that both sources were empty. It did not compare all field values or every page. The run exited successfully without patient writes.

## Repeating the hosted read checks

Run local Vite on localhost port 5173 and FastAPI on 127.0.0.1 port 8000 against the same test project. From frontend run `node scripts/verify-patient-reads.mjs --anonymous` for anonymous checks only. Omit the flag to open Chrome. Sign in with a completed fictional account and continue to the dashboard. Repeat in the second window with a different completed fictional account. Leave both windows open until the runner exits.

The runner uses the app's Supabase client and owner-bound API client. It verifies distinct Auth identities, compares returned API record IDs with direct owner reads and checks both directions for cross-account visibility on nine tables. Empty tables lack positive isolation evidence. The runner signs out its temporary sessions on success. It does not create, update or delete patient records. Hosted write denial, concurrent writes and transaction rollback are outside this read-only run. Never run the older mutation script against shared records.
