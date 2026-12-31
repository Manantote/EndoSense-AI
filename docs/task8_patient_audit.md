# Task 8.1 Patient experience audit

Reviewed commit `18a35b3` on `feature/patient-experience-finalization`. Scope covers M01–M03 and L01–L02. Evidence comes from code inspection and isolated Node examples using fictional data. Browser accessibility, network outages and hosted writes were not exercised in this audit.

## 8.2 Dashboard reliability and cycle accuracy

Start with independent loading. A failed log request must never look like a successful empty response. Otherwise a patient could open a blank form over a saved check-in.

| Finding | Evidence in frontend/src | Acceptance check |
| --- | --- | --- |
| M02 One request can hide the whole grid | pages/patient/Dashboard.tsx lines 157–185 and 269–280 combine logs, cycles and wearables with Promise.all. The profile catch silently converts any failure to null. | Fail each feed separately. Keep successful sections usable. Distinguish loading, empty and error. Retry only the failed feed. Block edits that depend on an unread record. Preserve successful saves through late responses. |
| M01 Long cycles lose older entries | Dashboard.tsx lines 160–166 and 228–234 fetch 31 days and label the count since cycle start. ReportDialog reuses the count. | Fetch the full required interval with pagination or label exact partial coverage. Match report and dashboard. Distinguish no observations, explicit no bleeding and recorded bleeding. |
| M01 Elapsed hours drift from calendar days | Dashboard.tsx lines 228–231 round milliseconds since local noon. The ring divides by 30 and the estimate message is unconditional. | Count local calendar dates inclusively. Test midnight, daylight saving changes, backdated starts and missing history. Avoid implying a fixed cycle length or promising a prediction. |

### Reproductions

- In Node with TZ set to America/New_York, the existing expression for a March 7, 2026 start returned day 2 at 00:15 on both March 8 and March 9. March 9 should be day 3.
- On November 9 a cycle starting October 1 with bleeding logged October 1, October 2 and November 8 yielded one recorded day in the dashboard window starting October 10. The full interval has three.
- With resolved profile, logs and cycles, a rejected wearable promise rejected the combined load. The component's error branch replaces the grid. Test this in the browser with an intercepted wearable failure.

Keep App.tsx PatientGate identity and completion checks mandatory. An expired session or account switch must clear prior patient state even when other requests succeed. Keep research controls independent of tracking.

## 8.3–8.4 Profile, history and reports

| Area | Implemented | Gap and proposed verification |
| --- | --- | --- |
| Profile | services/apiClient.ts exposes getProfile and updateProfile. backend/app/api/v1/profiles.py handles GET and PUT with omitted fields preserved and mutually exclusive age sources. | No patient editor calls updateProfile. Submit only changed fields, reload, check the greeting and goals, test cancel and failure, and confirm the second account remains unchanged. |
| Daily history | Dashboard loads recent logs and edits today. FastAPI daily_logs.py supports date filters, limit up to 366 and offset. | Add offset to the client and a dated read-only history view. Verify sparse dates, zero pain, missing fields and pagination beyond 31 days. |
| Cycle history | Dashboard loads 12 starts, displays the latest and allows recording a start. cycles.py supports date filtering and pages up to 200. | Expose range and offset in the client. Show older starts, preserve unknown end dates and test a backdated insertion across page boundaries. |
| Questionnaires | questionnaires.py provides authenticated list and detail endpoints. | Confirm whether history should include submitted questionnaires. If included, use read-only version-aware labels and preserve unknown historical fields. |
| Report | components/dashboard/ReportDialog.tsx builds a preview from loaded entries. weeklySummary counts the last seven calendar days while recent records are the latest seven entries. | Label both intervals explicitly. Provide a date-bounded descriptive summary using existing reads. No durable report endpoint was identified. Saving an immutable copy requires a separate retention, ownership and storage decision. |

No database migration appears necessary for dashboard fixes, profile edits, paginated history or a regenerated summary. A saved snapshot must retain the original content even when underlying entries change. Treat it as a separate scope decision. Keep clinician sharing, research export and diagnosis outside this work.

## 8.5 Navigation and cleanup

- L01. About inherits 1 of 5 from OnboardingLayout, Consent starts again at 1 of 7 and Review displays 6 of 7. Derive labels from one ordered list for About through Review. Check back, resume and keyboard announcements. Navigation.tsx pins Overview as active. Reflect the visible section on desktop and mobile.
- L02. No active import of services/onboardingStorage.ts was found. It still contains browser draft writers. Preserve AuthProvider cleanup of legacy keys. Move the date helper used by healthAnalytics.ts out of data/mockHealthData.ts before retiring fixtures. Test that health answers never enter browser storage. Reconcile architecture documentation with the active FastAPI and Supabase paths.

## 8.6 Verification plan

Use fictional accounts only. Add deterministic calendar and coverage tests, API pagination and partial profile tests, then browser checks for failed feeds, delayed retries, account switching and report consistency. Check keyboard focus and return, mobile keyboard visibility, reduced motion and light, dark and system themes. Reuse Botanical Glass components. Record hosted checks separately from mocked results.
