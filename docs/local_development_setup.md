# Local Development Setup & Troubleshooting (Windows PowerShell)

---

## 1. Prerequisites

| Tool | Verified Version in This Machine | Notes |
| --- | --- | --- |
| Git | `2.52.0` | Required for branch/worktree workflow |
| Node.js / npm | `v24.12.0` / `11.6.2` | Frontend (`frontend/`) |
| Python | `3.12.9` | Backend virtualenv (`backend/.venv`) |
| PostgreSQL (optional local tests) | `18.4` (`C:\Program Files\PostgreSQL\18\bin\`) | Used for disposable local RLS regression checks |
| Docker / Supabase CLI / `gh` | Not installed | Not required to run FastAPI + Vite against the dev Supabase project |

---

## 2. Running the FastAPI Backend (`feature/endosense-database`)

```powershell
cd backend

# One-time venv setup (already created on this machine)
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# One-time local env (never commit backend/.env)
Copy-Item .env.example .env
# Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (publishable key ONLY — never service_role)

# Run server (IMPORTANT: run from inside backend/ so .env loads!)
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

- Swagger UI: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/v1/health`

Run backend tests:
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

Run live two-account HTTP verification (fictional accounts only; never commit passwords):
```powershell
$env:API_BASE_URL = "http://127.0.0.1:8000/api/v1"
$env:SUPABASE_URL = "https://hysjexmyiylncjcxyhoh.supabase.co"
$env:SUPABASE_PUBLISHABLE_KEY = "<sb_publishable_key>"
$env:TEST_USER_A_EMAIL = "<fictional-a@example.com>"
$env:TEST_USER_A_PASSWORD = "<password-a>"
$env:TEST_USER_B_EMAIL = "<fictional-b@example.com>"
$env:TEST_USER_B_PASSWORD = "<password-b>"
backend\.venv\Scripts\python.exe backend\scripts\verify_live_supabase.py
```

---

## 3. Running the Frontend (`http://127.0.0.1:5174`)

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5174
```

Verify quality gates:
```powershell
cd frontend
npm run typecheck
npm run lint
npm test
npm run build
```

> **Note:** On `feature/endosense-database`, the frontend is the 7-screen onboarding + mock dashboard prototype. Real Supabase Auth screens live on `origin/feature/supabase-auth-integration` (branched as `feature/patient-onboarding-integration` for Stage B integration).

---

## 4. Supabase Auth Redirect URLs to Verify in Dashboard

In **Supabase Dashboard → Authentication → URL Configuration**, confirm both redirect URLs are allowlisted:
- `http://127.0.0.1:5174/auth/callback`
- `http://127.0.0.1:5174/auth/reset-password`

Also enable **Leaked Password Protection** under **Authentication → Password Security** (flagged by Supabase Security Advisor).

---

## 5. Common Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| `503 database_not_configured` | `uvicorn` started outside `backend/`, or `backend/.env` missing | Run `uvicorn` from inside `backend/` so `env_file=".env"` loads. |
| `401 invalid_token` | Expired JWT, wrong issuer/audience, or JWKS unreachable | Confirm `SUPABASE_URL` has no trailing slash and `SUPABASE_JWT_VERIFY_MODE=jwks` (or `auth_api` as fallback). |
| `CORS error` in browser | Frontend running on an unlisted port | Serve Vite on `http://127.0.0.1:5174` or `http://localhost:5173`. Never set wildcard `*` with credentials. |
| `422 validation_error` on `user_id` | Client sent `user_id` or protected field (`onboarding_status`) | Remove `user_id` and system-managed fields from payloads; FastAPI derives identity from the verified JWT. |
| `409 conflict` on `/onboarding/complete` | Same `idempotency_key` reused with modified payload | Generate a fresh UUID `idempotency_key` for a new submission; reuse the same key only when retrying the exact same payload. |
| `git fetch` fails with `SEC_E_UNTRUSTED_ROOT` | Corporate/local TLS inspection proxy untrusted by Windows Schannel | Use your normal trusted network/GitHub Desktop or install the legitimate root CA — never disable TLS verification globally. |
