// Run from repository root with @electric-sql/pglite on NODE_PATH.
// In-memory only. No hosted credentials, connections or persistent fixtures.
const { PGlite } = require('@electric-sql/pglite')
const { readFileSync } = require('node:fs')
const read = path => readFileSync('supabase/' + path, 'utf8').replace(/^\\set ON_ERROR_STOP on$/gm, '')
const candidate = 'review/task7_patient_safeguards.sql'
const tests = 'tests/task7_safeguards.sql'
const rollback = 'review/task7_rollback.sql'

async function run() {
  const db = new PGlite()
  const apply = async path => {
    await db.exec(read(path))
    console.log('PASS', path)
  }
  const catalog = async () => JSON.stringify([
    ...(await db.exec(read('inspection/task7_preflight.sql'))).map(r => r.rows),
    (await db.query(`select pg_get_functiondef(oid),proacl::text from pg_proc
      where pronamespace='public'::regnamespace and proname='complete_onboarding'`)).rows
  ])
  const records = async () => {
    const rows = []
    for (const table of ['profiles','daily_logs','menstrual_cycles','wearable_daily',
      'screening_results','onboarding_submissions','onboarding_drafts','questionnaires','consent_records']) {
      rows.push((await db.query(`select to_jsonb(t) from public.${table} t order by to_jsonb(t)`)).rows)
    }
    return JSON.stringify(rows)
  }
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
      $$;
      grant usage on schema auth to public;`)
    await apply('migrations/20261215000100_endosense.sql')
    await apply('migrations/20261221000100_endosense_v2.sql')
    const baseline = await catalog()
    await apply(candidate)
    const calendar = 'review/task7_calendar.sql'
    const boundary = 'tests/task7_calendar.sql'
    await apply(calendar)
    await apply(boundary)
    await apply('tests/rls_regression.sql')
    const fixtures = await records()
    for (const path of [tests, rollback, candidate, calendar, boundary, tests]) {
      await apply(path)
      if (path === rollback && baseline !== await catalog()) throw Error('V2 catalog mismatch')
      if (fixtures !== await records()) throw Error('Fixture changes after ' + path)
    }
    console.log('PASS V2 restoration and fixture preservation')
  } finally {
    await db.close()
  }
}
run().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
