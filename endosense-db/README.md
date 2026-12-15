# EndoSense AI • Supabase development database

Already created the tables in SQL Editor? Skip the migration. Start with [the two-user check](examples/browser-check.sql) and section 3 of [the guide](START-HERE.md). Use fictional accounts only. The script rolls back test changes. A successful test checks isolation of daily logs, not the full production configuration.

## Authentication decision for the team

The [project design](../docs/database_schema.md) proposes local PostgreSQL, FastAPI password authentication and Alembic. This separate development setup requires Supabase Auth. A locally issued FastAPI token alone cannot populate auth.users and auth.uid() here.

For this setup, register and sign in through Supabase Auth once. Use the signed-in client for the [example queries](examples/endosense.mjs). If adding FastAPI, validate Supabase tokens and forward the user session for patient operations so RLS applies. Do not duplicate passwords or use service credentials for patient requests. If retaining standalone local authentication, design a separate Alembic migration for that identity model before integration.

The baseline SQL is for a fresh Supabase database only. Manual SQL Editor runs do not register CLI migration history. Compare the live schema and reconcile migration history before enabling automatic deployments. The step-by-step version may name the insert policy insert_own instead of add_own.

No production rollout, doctor access, consent workflow, training or real patient data is included.
