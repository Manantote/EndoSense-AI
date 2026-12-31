# Task 4 · Live two-account verification

**Outcome** — The two-account checks covering the repository verifier's scenarios passed on the completed run. This supplements the [earlier read-only run](task4_read_only_results.md). The scope is the tested patient operations, not a general security certification.

## Environment and method

Local FastAPI on loopback, hosted EndoSense Supabase Auth and PostgREST, two distinct fictional accounts. A temporary local runner used the publishable key and each user's own session. It followed the scenarios in backend/scripts/verify_live_supabase.py with additional empty-account preconditions, checks in both directions and individual record filters. The original script was not run unchanged. The operator enabled the optional mutation-denial checks.

The first attempt received 200 from Auth for A but 401 from /me. It stopped before patient writes and signed out. Cause undetermined. On a new run both initial /me calls succeeded without invoking the added retry. No authentication configuration was changed.

## Observed results on the completed run

| Area | Result | Evidence |
|---|---|---|
| Authentication | Pass | Both sign-ins returned 200. FastAPI matched both distinct identities. Both local-scope logout calls returned 204. |
| Anonymous access | Pass | Eight protected GET routes returned 401, covering identity, profile, draft, questionnaire list, logs, cycles, consents and wearables. |
| Preconditions | Pass | Both sessions saw no profiles, drafts, questionnaires, daily logs, cycles, consent events, submission receipts or wearable rows before writes. |
| Profiles | Pass | Supplied owner rejected with 422 for both. Profile creation and edits succeeded under the correct identities. |
| Checkpoints | Pass | Both accounts saved and restored separate draft snapshots. Direct reads returned only the respective owner's draft. Completing A preserved B's pending draft. Both drafts cleared after their own completion. |
| Completion | Pass | Both showed completed status. Identical replay returned the same questionnaire ID with replay flag. Changed content under the same key returned 409, retaining one questionnaire and the original goal per account. |
| Questionnaire reads | Pass | Own detail returned the matching owner. Other account received 404 in each direction. |
| Daily observations | Pass | The API preserved null pain and symptoms and normalized Medium to moderate. A subsequent update returned zero pain and an empty symptom array on the same row ID, with one row per account. This does not test the browser editor's handling of untouched symptoms. |
| Consent | Pass | Each account recorded required setup terms and a research decline, then a withdrawal. The history retained three events per account. No research opt-in or research processing was tested. |
| Direct access | Pass | Other-account reads returned no rows for each new daily, cycle, questionnaire and withdrawal record. Other-account daily updates and daily and cycle deletes were denied or affected zero rows. Owner deletes of the new questionnaire and withdrawal event were also blocked. Each original row was re-read and compared unchanged. |
| List consistency | Pass | Profile, questionnaire, log, cycle and consent reads were owner-scoped and disjoint. API list IDs were subsets of the corresponding authenticated database results. |
| Wearable isolation | Inconclusive | Both lists were empty. No measurements were fabricated. |

## Remaining scope

The two fictional accounts and their synthetic records remain in the hosted development project. No schema, policy or application change was made. Use fresh accounts for a repeat of the empty-account workflow. Do not run the original broad consent deletion check on populated users.

Populated wearable isolation needs approved test fixtures. Experimental screening result visibility remains a separate release gate. No prediction or screening result was created or tested. Browser session switching, concurrent checkpoint races, generic questionnaire validation and preservation of omitted daily fields remain separate development tasks. Investigate the initial 401 if it recurs using sanitized error codes only.
