# Task 4 · Live two-account read checks

Two existing accounts identified by the user as containing fictional data were used against hosted EndoSense Supabase and local FastAPI. This was a separate read-only run. The write-capable verification script was not run.

## Observed results

- Health returned 200. Unauthenticated GET requests for me, profile, onboarding, questionnaires, daily logs, cycles, consents and wearables each returned 401.
- Both password sign-ins returned 200. The accounts had different Auth IDs. Both /me and profile responses matched the respective signed-in identity. Both onboarding reads succeeded.
- Both test sessions returned 204 on local-scope logout.

| Table | Direct Supabase read comparison | FastAPI check |
|---|---|---|
| profiles | Owner IDs matched, no overlap | Profile owner matched |
| questionnaires | Owner IDs matched, no overlap | Returned IDs belonged to the same account's Supabase result |
| daily_logs | Owner IDs matched, no overlap | Same ID subset check |
| menstrual_cycles | Owner IDs matched, no overlap | Same ID subset check |
| consent_records | Owner IDs matched, no overlap | Same ID subset check |
| wearable_daily | Both empty, isolation inconclusive | Empty on both paths |
| onboarding_drafts | Both empty, isolation inconclusive | Endpoint reachable for both accounts |

## Interpretation

The runner compared the returned rows using each account's own session. A nonempty comparison means at least one account returned rows. It does not imply both had examples. List checks compared IDs and empty versus nonempty results, without requiring complete pagination or comparing every field.

No patient records were written. These results do not establish targeted cross-account detail denials, write or delete restrictions, immutable history, completion replay, experimental result visibility or browser session switching. Use isolated fictional fixtures for outstanding checks. No passwords, tokens, account identifiers or patient values are included in this report.
