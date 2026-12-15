# EndoSense AI • Database setup

Use a fresh development project with fictional data. Supabase hosts PostgreSQL and handles login. You need a browser for steps 1–4. No local PostgreSQL, pgAdmin, Docker or credit card details are needed to run the SQL in an existing project.

## 1. Create one shared development project

1. Ask the login teammate whether a Supabase development project already exists. All screens must use the same project. If a project already has tables, compare their names and columns first. Never drop existing data to resolve an error.
2. Otherwise open https://supabase.com/dashboard and sign in. Choose New project, select or create your team organization, name it endosense-dev and choose a nearby available region. Generate a strong database password and save it in a password manager. Wait for provisioning.
3. The database password is for database administration. App users have separate logins in Authentication. Use individual team accounts and limit access to the admin dashboard, which can read private rows.

## 2. Build the tables once

1. From the repository root, open the migration directory. In supabase → migrations open 20261215000100_endosense.sql in Notepad or VS Code. Copy everything with Ctrl+A then Ctrl+C.
2. Open your project → SQL Editor → New query. Paste and click Run. A successful run may say “Success. No rows returned”. The transaction creates everything together.
3. Open Table Editor → public. Verify the five tables below. If you get “already exists”, stop and check the project. This is a one-time migration. Do not apply it again through a CLI pipeline. If the team already deploys with the CLI, use its migration workflow instead of the editor.
4. Keep Row Level Security (RLS) enabled. It filters rows using the signed-in user's UUID. A UUID is a unique account ID. Table Editor runs with elevated privileges and can show everyone's rows.

| Table | What to send | Behavior |
|---|---|---|
| profiles | display_name | Save after first successful sign-in. One per account. |
| questionnaires | version and answers as a JSON object | Each submission creates a history entry. Agree on stable question IDs and increment version when meanings change. |
| daily_logs | log_date YYYY-MM-DD in the user's local calendar, pelvic_pain 0–10 | One per day. Optional fatigue 0–10, period_started true/false, bleeding none/spotting/light/moderate/heavy. Missing means unknown. |
| wearable_daily | provider, log_date, steps, sleep_minutes or resting_hr_bpm | Trusted backend writes per provider and day. |
| screening_results | model_version, window_start, window_end, score 0–1, explanation JSON | Trusted backend writes. Show no result when empty. A score is not a diagnosis. |

All five use user_id → auth.users.id. The app omits user_id on writes. PostgreSQL fills it from the session. Deleting an Auth account cascades to these tables. Deleting an individual input does not remove derived results. Define retention and recomputation before real use.

## 3. Test in the browser before the UI is ready

1. Open Authentication → Users → Add user → Create new user. Create two distinct fictional accounts with unique passwords. Use auto-confirm for these demo accounts if available.
2. Open examples/browser-check.sql. Replace the two sample emails with the exact demo emails. Run the whole script in a new SQL Editor query.
3. Expect PASS or successful completion with no exception. It simulates both signed-in identities, checks that B cannot read or edit A's daily log and rolls the test back. No row should remain. If a check fails, stop integration and inspect the error. Do not disable RLS.
4. In a new query run this inspection. Expect five rows with true.

```sql
select relname, relrowsecurity from pg_class
where relnamespace='public'::regnamespace and relname in
('profiles','questionnaires','daily_logs','wearable_daily','screening_results');
```

## 4. Give the frontend team the connection details

Open Connect in the project dashboard. Copy the Project URL and publishable key (sb_publishable_...). Check Settings → API Keys if needed. Send only those two values and examples/endosense.mjs. Never share a secret key, service_role key, database password, connection string or test passwords in Git or chat.

For a JavaScript app using Vite, run npm install @supabase/supabase-js in the frontend folder. Put these two lines in its local .env.local file and restart the dev server. Other frameworks can use their own public configuration mechanism.

```text
VITE_SUPABASE_URL=replace_with_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=replace_with_publishable_key
```

Copy endosense.mjs next to the code below. Use the login teammate's existing client if available. These are separate button handlers, called in order by the UI.

```js
import {createClient} from '@supabase/supabase-js'
import {endosense} from './endosense.mjs'
const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
const api=endosense(db)
export async function register(email,password){
  const {error}=await db.auth.signUp({email,password})
  if(error) throw error
}
export async function login(email,password){
  const {error}=await db.auth.signInWithPassword({email,password})
  if(error) throw error
}
export const finishProfile=()=>api.saveProfile('Demo A')
export const submitForm=()=>api.submit('v1',{q1:true,q2:4})
export const saveDay=()=>api.saveDay({log_date:'2026-01-01',pelvic_pain:4,bleeding:'light'})
export const loadDashboard=()=>api.dashboard()
```

If registration requires email confirmation, confirm before signing in. Use a controlled inbox for testing that flow. No profile appears until finishProfile runs. Replace example values with form data. Send the full daily form when editing. Dashboard days are the latest 30 recorded dates, newest first. Clear cached data on logout. Never store passwords in public tables.

## 5. Optional automated checks

Use a current Node.js LTS in a development checkout. From its endosense-db folder run these commands.

```sh
npm install --no-save --package-lock=false @electric-sql/pglite@0.6.3 @supabase/supabase-js@2
node test.mjs
```

The first test runs embedded PostgreSQL with simulated Auth roles. For the live API check create a local .env file with PROJECT_URL, PUBLISHABLE_KEY, EMAIL_A, PASSWORD_A, EMAIL_B and PASSWORD_B on separate NAME=value lines. Use two empty confirmed demo accounts. Run node --env-file=.env examples/check.mjs. This writes demo rows to A. Delete both demo accounts afterwards and remove .env. Never commit it.

## Limits and references

Fields are proposed pending the team's final questionnaire. This design assumes Supabase Auth. No doctor access, automatic training, wearable sync or ML inference is enabled. Keep research datasets separate. Before collecting real health information, review consent, access, deletion, hosting and institutional requirements. Hosted Supabase stores data in the cloud.

- https://supabase.com/docs/guides/getting-started/quickstarts/reactjs
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/auth/managing-user-data
