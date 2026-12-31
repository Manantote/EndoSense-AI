import { mockPatientApi } from './patient-api'
import { expect, test, type Page, type Route } from '@playwright/test'

const fakeUser = {
  id: 'fictional-patient-01',
  aud: 'authenticated',
  role: 'authenticated',
  email: 'fictional@example.test',
  email_confirmed_at: '2026-01-01T00:00:00Z',
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: { preferred_name: 'Mira' },
  created_at: '2026-01-01T00:00:00Z',
}

function fakeSession() {
  return {
    access_token: 'mock-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'mock-refresh-token',
    user: fakeUser,
  }
}

async function mockAuth(page: Page, handler: (route: Route) => Promise<void>) {
  await page.route('**/auth/v1/**', handler)
}

test('registration requests verification and does not sign in without a session', async ({ page }) => {
  let signupRequests = 0
  await mockAuth(page, async route => {
    if (new URL(route.request().url()).pathname.endsWith('/signup')) {
      signupRequests += 1
      await route.fulfill({ json: { id: fakeUser.id, email: fakeUser.email, user_metadata: { preferred_name: 'Mira' }, created_at: fakeUser.created_at } })
      return
    }
    await route.fulfill({ json: {} })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('heading', { name: 'Create your account.' })).toBeVisible({ timeout: 5000 })
  await page.getByLabel('Preferred name').fill('Mira')
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByLabel('Confirm password').fill('fictional-password-123')
  await page.getByRole('checkbox', { name: /agree to the privacy terms/i }).check()
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByText(/confirmation email will arrive/i)).toBeVisible()
  expect(signupRequests).toBe(1)
  await expect(page.locator('.auth-face-back')).toHaveAttribute('aria-hidden', 'true')
})

test('login waits for Supabase response, then shows success and protected setup', async ({ page }) => {
  await mockAuth(page, async route => {
    const requestUrl = new URL(route.request().url())
    if (requestUrl.pathname.endsWith('/token')) {
      await new Promise(resolve => setTimeout(resolve, 650))
      await route.fulfill({ json: fakeSession() })
      return
    }
    await route.fulfill({ json: {} })
  })

  await page.goto('/')
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.locator('.auth-submit.is-loading')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Welcome, Mira.' })).toBeVisible({ timeout: 5000 })
  await mockPatientApi(page, fakeUser.id)
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  await expect(page.getByRole('button', { name: /Get Started/i })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Get Started/i })).toBeVisible()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/auth\/sign-in$/)
})

test('incorrect credentials and network failure never show authenticated success', async ({ page }) => {
  await mockAuth(page, async route => {
    if (new URL(route.request().url()).pathname.endsWith('/token')) {
      await route.fulfill({ status: 400, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } })
      return
    }
    await route.fulfill({ json: {} })
  })
  await page.goto('/')
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.locator('input[name="password"]').fill('incorrect-password')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.')
  await expect(page.locator('.auth-face-back')).toHaveAttribute('aria-hidden', 'true')

  await page.unrouteAll()
  await page.route('**/auth/v1/**', route => route.abort('failed'))
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toHaveText(/connection problem/i)
  await expect(page.locator('.auth-face-back')).toHaveAttribute('aria-hidden', 'true')
})

test('password recovery sends a redirect to the reset route and expired callbacks stay unauthenticated', async ({ page, baseURL }) => {
  let recoveryRedirect = ''
  await mockAuth(page, async route => {
    if (new URL(route.request().url()).pathname.endsWith('/recover')) {
      const requestUrl = new URL(route.request().url())
      recoveryRedirect = requestUrl.searchParams.get('redirect_to') ?? String(route.request().postDataJSON()?.redirect_to ?? '')
      await route.fulfill({ status: 200, json: {} })
      return
    }
    await route.fulfill({ json: {} })
  })
  await page.goto('/auth/recovery')
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.getByRole('button', { name: /Send reset link/ }).click()
  await expect(page.getByRole('alert')).toHaveText(/password reset email will arrive/i)
  expect(recoveryRedirect).toBe(new URL('/auth/reset-password', baseURL).href)

  await page.goto('/auth/callback?error=access_denied')
  await expect(page.getByRole('heading', { name: 'This link could not be confirmed.' })).toBeVisible()
  await page.goto('/auth/reset-password')
  await expect(page.getByRole('heading', { name: 'Recovery link unavailable.' })).toBeVisible()
})

test('dashboard restores the session and supports mobile sign-out', async ({ page }) => {
  await mockPatientApi(page, fakeUser.id, true)
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  await page.goto('/dashboard')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  await expect(page).toHaveURL(/dashboard$/)
  await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 375, height: 812 })
  await page.reload()
  const logout = page.getByRole('button', { name: 'Sign out of EndoSense' })
  await expect(logout).toBeInViewport()
  await logout.click()
  await expect(page).toHaveURL(/sign-in$/)
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/sign-in$/)
})

test('mobile check-in saves zero separately from unanswered and explicit no symptoms', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await mockPatientApi(page, fakeUser.id, true)
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  const writes: unknown[] = []
  let entry: Record<string, unknown> | null = null
  await page.route('**/api/v1/patient/daily-logs**', async route => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({ json: entry ? [entry] : [] })
    const body = request.postDataJSON()
    writes.push(body)
    entry = { symptoms: null, log_date: request.url().split('/').pop(), ...entry, ...body }
    await route.fulfill({ json: entry })
  })
  await page.goto('/auth/sign-in')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  const button = (name: string | RegExp) => page.getByRole('button', { name })
  await button('Sign in').click()
  await button('Continue to secure setup').click()
  await button('Start check-in').click()
  await expect(button('Confirm and save')).toBeDisabled()
  await page.getByLabel('Pelvic pain from zero to ten').fill('0')
  await button('Confirm and save').click()
  await button(/Edit today/).click()
  await expect(button('Not answered')).toHaveAttribute('aria-pressed', 'true')
  await button('None of these').click()
  await button('Confirm and save').click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.reload()
  await button(/Edit today/).click()
  await expect(button('None of these')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Pelvic pain from zero to ten')).toHaveValue('0')
  await button('Not answered').click()
  await button('Confirm and save').click()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect(writes).toEqual([{ pelvic_pain: 0 }, { symptoms: [] }, { symptoms: null }])
})

test('research withdrawal stays independent of tracking after reload', async ({ page }) => {
  await mockPatientApi(page, fakeUser.id, true)
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  let withdrawn = false
  await page.route('**/api/v1/patient/consents/research/current', route => route.fulfill({
    json: { decision: withdrawn ? 'withdrawn' : 'granted', eligible: !withdrawn },
  }))
  await page.route('**/api/v1/patient/consents', async route => {
    const event = route.request().postDataJSON()
    expect(event).toMatchObject({ purpose: 'research', decision: 'withdrawn', policy_version: 'v1' })
    withdrawn = true
    await route.fulfill({ status: 201, json: event })
  })
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('/auth/sign-in')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Sign in').click()
  await button('Continue to secure setup').click()
  await button('Withdraw research consent').press('Enter')
  await button('Cancel').click()
  expect(withdrawn).toBe(false)
  await button('Withdraw research consent').click()
  await button('Confirm withdrawal').press('Enter')
  await expect(page.getByText('Withdrawn', { exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Withdrawn', { exact: true })).toBeVisible()
  await expect(button('Start check-in')).toBeEnabled()
})

test('a wearable outage leaves tracking available and retries only wearables', async ({ page }) => {
  await mockPatientApi(page, fakeUser.id, true)
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  let offline = true
  let wearableReads = 0
  let logReads = 0
  await page.route('**/patient/wearables**', route => {
    wearableReads++
    return offline ? route.fulfill({ status: 503 }) : route.fulfill({ json: [] })
  })
  await page.route('**/patient/daily-logs**', route => {
    logReads++
    return route.fallback()
  })
  await page.goto('/dashboard')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  const retry = page.getByRole('button', { name: 'Retry wearable data' })
  await expect(retry).toBeVisible()
  await page.getByRole('button', { name: 'Start check-in' }).click()
  await page.getByRole('button', { name: 'Close check-in' }).click()
  await expect(page.getByRole('heading', { name: 'Weekly tracking' })).toBeVisible()
  const before = { wearableReads, logReads }
  expect(before.logReads).toBeGreaterThan(0)
  offline = false
  await retry.click()
  await expect(page.getByText('No recent measurement')).toHaveCount(2)
  expect(wearableReads).toBe(before.wearableReads + 1)
  expect(logReads).toBe(before.logReads)
})

test('profile edits are partial, recover from errors and survive reload', async ({ page }) => {
  await mockPatientApi(page, fakeUser.id, true)
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  const profile = { user_id: fakeUser.id, display_name: 'Mira', age_years: 26, height_cm: 161, goal_preference: 'tracking' }
  const writes: unknown[] = []
  await page.route('**/patient/profile', route => {
    if (route.request().method() === 'PUT') {
      const patch = route.request().postDataJSON()
      writes.push(patch)
      if (writes.length === 1) return route.fulfill({ status: 503 })
      Object.assign(profile, patch)
    }
    return route.fulfill({ json: profile })
  })
  await page.goto('/dashboard')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  await page.getByRole('button', { name: 'My profile' }).click()
  const name = page.getByLabel('Preferred name')
  await name.fill('Discard me')
  await page.getByRole('button', { name: 'Cancel' }).click()
  expect(writes).toHaveLength(0)
  await page.setViewportSize({ width: 375, height: 812 })
  const avatar = page.getByRole('button', { name: 'Edit profile' })
  await avatar.click()
  await expect(name).toHaveValue('Mira')
  const save = page.getByRole('button', { name: 'Save changes' })
  await expect(save).toBeDisabled()
  await page.getByLabel('Height (cm)').fill('500')
  await save.click()
  expect(writes).toHaveLength(0)
  await page.getByLabel('Height (cm)').fill('161')
  await name.fill('River')
  await page.getByLabel('My goal').selectOption('both')
  await page.getByLabel('Age format').selectOption('dob')
  await page.getByLabel('Date of birth', { exact: true }).fill('2000-01-01')
  await save.click()
  await expect(page.getByText(/Could not confirm your changes/)).toBeVisible()
  await expect(name).toHaveValue('River')
  await save.click()
  await expect(page.getByText('Profile saved', { exact: true })).toBeVisible()
  const patch = { display_name: 'River', age_years: null, date_of_birth: '2000-01-01', goal_preference: 'both' }
  expect(writes).toEqual([patch, patch])
  await expect(page.getByRole('heading', { name: /River/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: /River/ })).toBeVisible()
  await avatar.click()
  await expect(page.getByLabel('Date of birth', { exact: true })).toHaveValue('2000-01-01')
  await page.keyboard.press('Escape')
  await expect(avatar).toBeFocused()
})

test('history pagination, report coverage and keyboard access', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
  await mockPatientApi(page, fakeUser.id, true)
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  const logs = Array.from({ length: 13 }, (_, i) => ({
    log_date: '2025-01-' + String(13 - i).padStart(2, '0'),
    pelvic_pain: i === 0 ? 0 : null, bleeding: i === 0 ? 'none' : null,
    symptoms: i === 0 ? [] : null,
  }))
  let offline = true
  await page.route('**/patient/daily-logs**', route => {
    const params = new URL(route.request().url()).searchParams
    if (params.has('from')) {
      return route.fulfill({ json: logs.filter(row => row.log_date >= params.get('from')! && row.log_date <= params.get('to')!) })
    }
    if (offline) return route.fulfill({ status: 503 })
    return route.fulfill({ json: logs.slice(Number(params.get('offset'))) })
  })
  await page.route('**/patient/cycles**', route => {
    const offset = Number(new URL(route.request().url()).searchParams.get('offset'))
    return route.fulfill({ json: logs.slice(offset).map(row => ({ id: row.log_date, start_date: row.log_date })) })
  })
  await page.goto('/dashboard')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  const trigger = page.getByRole('button', { name: 'View history & report' })
  await page.getByRole('button', { name: 'Health reports' }).click()
  await expect(trigger).toBeInViewport()
  await trigger.click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('From', { exact: true }).fill('2025-01-12')
  await dialog.getByLabel('Through').fill('2025-01-13')
  await dialog.getByText('Apply dates').click()
  await expect(dialog.getByText('2 of 2 days logged')).toBeVisible()
  await expect(dialog.getByText(/Average recorded pain 0.0/)).toBeVisible()
  await expect(dialog.getByText('0/10', { exact: true })).toBeVisible()
  await expect(dialog.getByText('Bleeding reported on 0 of 1 day with an answer')).toBeVisible()
  await dialog.getByLabel('From', { exact: true }).fill('2025-01-01')
  await dialog.getByText('Apply dates').click()
  await expect(dialog.getByText('13 of 13 days logged')).toBeVisible()
  const pdf = await page.pdf({ format: 'A4' })
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length).toBeGreaterThan(1)
  await page.emulateMedia({ media: 'print' })
  await expect(trigger).toBeHidden()
  await expect(dialog.getByText('Health summary')).toBeVisible()
  await page.emulateMedia({ media: 'screen', colorScheme: 'light' })
  await page.setViewportSize({ width: 360, height: 740 })
  await dialog.getByText('Daily history').click()
  await expect(dialog.getByRole('alert')).toBeVisible()
  offline = false
  await dialog.getByText('Retry').click()
  await expect(dialog.locator('article')).toHaveCount(12)
  await dialog.getByText('Older').click()
  await expect(dialog.getByText('2025-01-01')).toBeVisible()
  await expect(dialog.getByText('Older')).toBeDisabled()
  await dialog.getByText('Cycle history').click()
  await expect(dialog.locator('article')).toHaveCount(12)
  await dialog.getByText('Older').click()
  await expect(dialog.getByText('Started 2025-01-01')).toBeVisible()
  await expect(dialog.getByText('End date not recorded')).toBeVisible()
  await dialog.getByText('Newer').click()
  await expect(dialog.getByText('Page 1')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(trigger).toBeFocused()
})

test('fresh patient completes setup, sees empty tracking and can preview history after reload', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  let completed = false
  let goal = 'both'
  let submission
  await mockPatientApi(page, fakeUser.id)
  await page.route('**/api/v1/**', route => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/onboarding/complete')) {
      submission = route.request().postDataJSON()
      completed = true
      return route.fulfill({ json: { onboarding_status: 'completed' } })
    }
    if (path.endsWith('/onboarding') && route.request().method() === 'PUT') {
      return route.fulfill({ json: { exists: true, updated_at: new Date().toISOString() } })
    }
    if (completed && (path.endsWith('/me') || path.endsWith('/profile'))) {
      return route.fulfill({ json: { user_id: fakeUser.id, onboarding_status: 'completed', display_name: 'Mira', goal_preference: goal } })
    }
    return route.fallback()
  })
  await mockAuth(page, route => route.fulfill({ json: route.request().url().includes('/token') ? fakeSession() : {} }))
  await page.goto('/dashboard')
  await page.getByLabel('Email address').fill(fakeUser.email)
  await page.locator('input[name="password"]').fill('fictional-password-123')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click()
  await click('Get Started')
  await click('Next')
  await page.getByRole('checkbox').check()
  await click('Next')
  await page.getByPlaceholder('e.g. Anaya').fill('Mira')
  await click('Next')
  await click('Next')
  await click('Next')
  await page.getByText('Track and Assess', { exact: true }).click()
  await click('Next')
  await click('Submit')
  await click('Go to Dashboard')
  expect(submission).toMatchObject({ answers: { onboarding_skipped_all_optional: true }, skipped_question_ids: [], goal_preference: 'both' })
  await expect(page.getByText('No check-in recorded today')).toBeVisible()
  await expect(page.getByText('Historical assessment')).toBeVisible()
  goal = 'assessment'
  await page.setViewportSize({ width: 375, height: 812 })
  await page.reload()
  await page.getByText('How it works', { exact: true }).press('Enter')
  await expect(page.getByText(/Opening this preview/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start questionnaire' })).toBeDisabled()
  goal = 'tracking'
  await page.reload()
  await expect(page.getByText('No check-in recorded today')).toBeVisible()
  await expect(page.getByText('Historical assessment')).toHaveCount(0)
})
