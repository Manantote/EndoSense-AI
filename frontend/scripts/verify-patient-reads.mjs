// Run from frontend with the local Vite and API servers running.
// Use two distinct fictional accounts with completed onboarding.
import { chromium } from '@playwright/test'
import console from 'node:console'
import process from 'node:process'

const { fetch, AbortSignal } = globalThis
const app = 'http://localhost:5173'
const api = 'http://127.0.0.1:8000/api/v1'
const routes = ['me', 'questionnaires', ...[
  'profile', 'onboarding', 'cycles', 'daily-logs', 'consents',
  'consents/research/current', 'wearables',
].map(path => 'patient/' + path)]

function check(ok, label) {
  console.log(ok ? 'PASS' : 'FAIL', label)
  if (!ok) throw new Error()
}

async function anonymous() {
  const status = async path => (await fetch(api + '/' + path, {
    redirect: 'error', signal: AbortSignal.timeout(10000),
  })).status
  check(await status('health') === 200, 'API health')
  for (const path of routes) check(await status(path) === 401, 'Anonymous rejection ' + path)
}

async function login(browser, label) {
  const page = await browser.newPage()
  await page.goto(app + '/auth/sign-in')
  await page.getByRole('button', { name: 'Sign in', exact: true }).waitFor()
  console.log('Ready for fictional account ' + label + '. Sign in and continue to the dashboard.')
  await page.waitForURL(app + '/dashboard', { timeout: 900000 })
  await page.getByRole('button', { name: 'Edit profile' }).waitFor()
  const id = await page.evaluate(async () => {
    const { supabase } = await import('/src/services/supabase.ts')
    return (await supabase.auth.getUser()).data.user?.id
  })
  check(Boolean(id), label + ' verified Supabase identity')
  return { page, id, label }
}

async function verify({ page, id, label }, other) {
  const checks = await page.evaluate(async ({ id, other }) => {
    const { supabase } = await import('/src/services/supabase.ts')
    const { createApiClient } = await import('/src/services/apiClient.ts')
    const client = createApiClient(id, () => {})
    const results = {}
    const me = await client.getMe()
    const profile = await client.getProfile()
    results.identity = me.user_id === id && profile.user_id === id && me.onboarding_status === 'completed'
    const draft = await client.getOnboardingDraft()
    results.completedWithoutDraft = draft.exists === false
    const status = await client.getResearchStatus()
    results.consent = typeof status.eligible === 'boolean' && (!status.eligible || status.decision === 'granted')
    const feeds = {
      daily_logs: await client.getDailyLogs(),
      menstrual_cycles: await client.getCycles(),
      consent_records: await client.getConsents(),
      wearable_daily: await client.getWearables(),
    }
    for (const table of ['profiles', 'onboarding_drafts', 'onboarding_submissions',
      'questionnaires', 'screening_results', ...Object.keys(feeds)]) {
      const { count, error } = await supabase.from(table)
        .select('user_id', { head: true, count: 'exact' }).eq('user_id', other)
      results[table + ' other owner hidden'] = !error && count === 0
      const own = await supabase.from(table)
        .select('user_id', { head: true, count: 'exact' }).eq('user_id', id)
      results[table + ' own read'] = !own.error && own.count !== null &&
        (table === 'profiles' ? own.count === 1 :
          ['questionnaires', 'onboarding_submissions', 'consent_records'].includes(table) ? own.count > 0 : true)
      if (own.count === 0) results[table + ' positive fixture'] = null
      if (feeds[table]) {
        const ids = feeds[table].map(row => row.id)
        if (ids.length === 0) results[table + ' API match'] = own.count === 0
        else {
          const match = await supabase.from(table).select('id').eq('user_id', id).in('id', ids)
          results[table + ' API match'] = !match.error && match.data.length === ids.length
        }
      }
    }
    return results
  }, { id, other })
  for (const [name, ok] of Object.entries(checks)) {
    if (ok === null) console.log('SKIP', label, name, '(empty)')
    else check(ok, label + ' ' + name)
  }
}

async function main() {
  await anonymous()
  if (process.argv.includes('--anonymous')) return
  const browser = await chromium.launch({ channel: 'chrome', headless: false })
  try {
    const a = await login(browser, 'A')
    const b = await login(browser, 'B')
    check(a.id !== b.id, 'Distinct accounts')
    await verify(a, b.id)
    await verify(b, a.id)
    for (const { page, label } of [a, b]) {
      const signedOut = await page.evaluate(async () => {
        const { supabase } = await import('/src/services/supabase.ts')
        return !(await supabase.auth.signOut({ scope: 'local' })).error
      })
      check(signedOut, label + ' test session sign-out')
    }
  } finally {
    await browser.close()
  }
}

main().catch(() => {
  console.error('Verification incomplete. No response bodies or credentials logged.')
  process.exitCode = 1
})
