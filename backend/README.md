# EndoSense AI — FastAPI Backend

Modular, privacy-focused FastAPI backend using **Supabase Auth** JWT verification and **PostgreSQL Row Level Security (RLS)**.

## Architecture Highlights

- **Single identity system:** validates Supabase JWTs (`ES256`/`RS256`/`EdDSA` via cached JWKS with key rotation, optional `HS256`, or `/auth/v1/user`). Never trusts client-supplied `user_id`.
- **RLS-enforced database access:** every patient request creates a request-scoped `SupabaseRestClient` forwarding the caller's Bearer JWT — zero shared mutable auth session, zero `service_role` key used for patient routes.
- **Atomic & idempotent onboarding:** `POST /api/v1/patient/onboarding/complete` delegates to PostgreSQL `public.complete_onboarding(...)` with an advisory transaction lock and SHA-256 request hash check.
- **No silent health defaults:** `pelvic_pain: null` stays `NULL` (skipped), `0` stays `0` (explicit no pain).

## Patient data

The [V2 questionnaire contract](../docs/questionnaire_data_contract.md) maps the supported basic onboarding v1 payload to storage. Keep [database safeguards](../docs/task7_verification.md) aligned with API validation. Patient routes exclude experimental screening results. Current research consent is checked independently from onboarding completion.

## Windows PowerShell Setup

```powershell
# 1. From repository root
cd backend

# 2. Create and activate isolated virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# 3. Install dependencies
pip install -r requirements.txt

# 4. Create local environment file (never commit backend\.env)
Copy-Item .env.example .env
# Edit .env with your shared Supabase project URL and publishable key only.

# 5. Run local API server
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open Swagger docs: `http://127.0.0.1:8000/docs`

## Run Automated Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

## API Testing Collection

Import [`postman_collection.json`](./postman_collection.json) into Postman. Configure `baseUrl` (`http://127.0.0.1:8000/api/v1`) and `accessToken` (from your disposable local test login — never commit real tokens).
