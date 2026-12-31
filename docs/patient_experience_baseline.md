# Patient experience development baseline

Branch `feature/patient-experience-finalization` starts at `d9c23d8` from origin/main. [Task 1](patient_application_review_c1b1a29.md) and the [PR review](pr6_v2_questionnaire_review.md) refer to the earlier test-all-prs checkout. The tracked application and migration trees matched at branch creation. The original PR draft was the only tracked difference. Its [reconciled successor](questionnaire_data_contract.md) records the current engineering decisions.

## Before implementation

| Working directory | Command | Observed result |
|---|---|---|
| frontend | npm.cmd test | 12 passed across 3 files |
| frontend | npm.cmd run typecheck | Exit 0 |
| frontend | npm.cmd run lint | Exit 0 |
| backend | .\.venv\Scripts\python.exe -m pytest -q --tb=no --disable-warnings | 13 passed, 56 warnings |

These results reflect installed dependencies and the existing local lockfile state. Pre-existing frontend/package-lock.json edits and the untracked root package-lock.json are outside this work. The local tests use mocks and simulated storage. The [31 acceptance cases](questionnaire_validation_test_plan.md) remain planned. Browser, hosted authentication and database policy checks have no new result here.

## Two-account verification handoff

Status — pending a disposable Supabase project and two distinct confirmed fictional accounts. No account was created and no email was sent.

| Fixture | Starting state | Intended role |
|---|---|---|
| Fictional A | Fresh confirmed account, no health records | Create synthetic draft, completion, consent, cycle and daily records |
| Fictional B | Separate fresh confirmed account, no shared identity | Check independent session and isolation from A |

1. Confirm the disposable project has the expected reviewed schema. Use only dedicated test inboxes controlled by the team. Keep the addresses, passwords and session material out of Git, screenshots and reports.
2. Configure the verification process privately with TEST_USER_A_EMAIL, TEST_USER_A_PASSWORD, TEST_USER_B_EMAIL and TEST_USER_B_PASSWORD. Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for the isolated project. Set API_BASE_URL to the test API ending in /api/v1. Check that the backend uses the same isolated project before starting. Do not assume the existing local server is suitable.
3. Confirm both identities are distinct and start with empty fixtures. Stop on mismatch. The existing backend/scripts/verify_live_supabase.py performs writes and deletion checks, including consent records. It is unsuitable for a shared patient environment.
4. During Task 4 record sanitized pass, fail or blocked outcomes for login, owner reads, isolation, immutable history, completion replay, and missing versus zero pain. Record any conditional checks skipped because prerequisites failed. Verify original fixture state after denied operations. Do not equate a health response with an authenticated pass.
5. Repeat after implementation and report changes in the feature PR. Keep test credentials out of the PR.
