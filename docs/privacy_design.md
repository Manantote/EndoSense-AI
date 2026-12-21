# Privacy and security design

**Status:** Proposed controls for team and institutional review. This is not a compliance certification. Use fictional accounts and health information in development. Hosted Supabase stores data in the cloud; choose and document the project region and access policy before use.

## Identity and authorization

Supabase Auth is the single user identity system for registration, email verification, sign-in, token refresh and password recovery. Do not retain the root README's proposed Argon2id/FastAPI password system alongside it. FastAPI validates Supabase access tokens and enforces patient-level ownership and narrowly scoped clinician authorization on every request. User IDs in client payloads do not grant access. RLS is enabled on patient tables and tested with separate fictional accounts. Keep service-role credentials server-side and out of browser bundles, source, logs and chat.

## Data handling and consent

Health data and incomplete onboarding progress are persisted only in authenticated, access-controlled backend storage; do not place sensitive values in browser `localStorage` or `sessionStorage`. Clear transient in-memory form data on logout and account changes. Store only fields necessary for the approved feature. Missing values remain unknown/null. Separate privacy/application terms, optional research participation and report-sharing permission; ordinary tracking and assessment must work when research consent is declined. Record policy version, choice, timestamp and withdrawal history. Revoke clinician access when consent is withdrawn, subject to the approved retention rules.

Research data eligibility requires explicit research consent, verification and dataset compatibility. De-identification does not alone guarantee anonymity. Keep direct identifiers outside research features and document re-identification risk, linkage handling, retention and access. Never merge unrelated datasets without provenance and compatibility review. Individual clinician feedback cannot trigger training or deployment.

## Access, storage and audit

Restrict clinician access to a verified clinician and specifically shared report/patient scope; avoid broad cross-patient access. Reports use private storage and expiring access. Audit privileged reads, writes, consent changes, report shares and model approval with minimum necessary metadata. Exclude health payloads, bearer tokens and credentials from logs. Define retention, account deletion, backups, report expiration, consent withdrawal and derived-data deletion before real collection.

Use TLS in transit and appropriately configured cloud/database/storage encryption at rest; verify provider configuration rather than assuming it. Establish secret management, least-privilege team access, incident handling and backup recovery procedures. Legal, institutional, age/minor, jurisdiction and consent requirements remain pending review.

## Patient-facing safeguards

Patient views distinguish personal descriptive statistics from experimental research. Do not frame unvalidated outputs as diagnoses or clinically reliable risk. Provide clinician-reviewed urgent medical guidance independently of any model result. Use fictional examples and demo data only.
