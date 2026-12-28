import { mockPatientApi } from './patient-api'
import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const fakeUser = { id: 'fictional-user-01', aud: 'authenticated', role: 'authenticated', email: 'fictional@example.test', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: { preferred_name: 'Mira' }, created_at: '2026-01-01T00:00:00Z' }
async function mockAuth(page: Page, result: 'success' | 'failure' = 'success') {
  await page.route('**/auth/v1/**', async route => {
    if (new URL(route.request().url()).pathname.endsWith('/token')) {
      await new Promise(resolve => setTimeout(resolve, 850))
      if (result === 'failure') {
        await route.fulfill({ status: 400, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } })
        return
      }
      await route.fulfill({ json: { access_token: 'mock-access-token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'mock-refresh-token', user: fakeUser } })
      return
    }
    await route.fulfill({ json: {} })
  })
}

async function fillCredentials(page: Page) {
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.locator('input[name="password"]').fill('fictional-password-123')
}

const shot = async (page: import('@playwright/test').Page, name: string) => {
  await mkdir('screenshots/auth', { recursive: true })
  await page.locator('.brand-intro').waitFor({ state: 'detached', timeout: 3000 }).catch(() => undefined)
  await page.screenshot({ path: `screenshots/auth/${name}.png`, fullPage: true, animations: 'disabled' })
}
const motionFrame = async (page: import('@playwright/test').Page, name: string) => {
  await mkdir('screenshots/auth', { recursive: true })
  await page.screenshot({ path: `screenshots/auth/${name}.png` })
}

test('authentication forms, route protection, and mocked Auth outcomes', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await shot(page, 'login-light')
  await expect(page.getByLabel('Email address')).toHaveAttribute('autocomplete', 'email')
  await expect(page.locator('input[name="password"]')).toHaveAttribute('autocomplete', 'current-password')
  const autofillRulesPresent = await page.evaluate(() => {
    const rules = Array.from(document.styleSheets).flatMap(sheet => {
      try { return Array.from(sheet.cssRules) } catch { return [] }
    })
    return rules.some(rule => rule.cssText.includes(':-webkit-autofill') && rule.cssText.includes('--auth-autofill'))
  })
  expect(autofillRulesPresent).toBe(true)
  expect(await page.locator('.auth-page').evaluate(el => getComputedStyle(el).getPropertyValue('--auth-autofill').trim())).toBe('#edf5ee')
  await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('dark')
  expect(await page.locator('.auth-page').evaluate(el => getComputedStyle(el).getPropertyValue('--auth-autofill').trim())).toBe('#172a20')
  await shot(page, 'login-dark')
  await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('light')
  await expect(page.getByLabel('Email address')).toHaveAttribute('autocomplete', 'email')
  await shot(page, 'wave-signup-0')
  await page.getByRole('button', { name: 'Create account' }).click()
  await page.waitForTimeout(250)
  await motionFrame(page, 'wave-signup-25')
  await page.waitForTimeout(180)
  await motionFrame(page, 'wave-signup-50')
  await page.waitForTimeout(290)
  await motionFrame(page, 'wave-signup-75')
  await page.waitForTimeout(320)
  await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
  await shot(page, 'wave-signup-100')
  await shot(page, 'registration-light')
  await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('dark')
  await shot(page, 'registration-dark')
  await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('light')
  await expect(page.getByRole('checkbox', { name: /privacy terms/i })).not.toBeChecked()
  await shot(page, 'wave-signin-0')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForTimeout(250)
  await motionFrame(page, 'wave-signin-25')
  await page.waitForTimeout(250)
  await motionFrame(page, 'wave-signin-50')
  await page.waitForTimeout(250)
  await motionFrame(page, 'wave-signin-75')
  await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  await shot(page, 'wave-signin-100')
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/auth\/sign-in/)
  await page.getByRole('button', { name: 'Show password' }).click()
  await expect(page.getByRole('textbox', { name: /Password Hide password/ })).toHaveAttribute('type', 'text')
  await expect(page.locator('.auth-preview-tools')).toHaveCount(0)
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.getByRole('textbox', { name: /Password Hide password/ }).fill('fictional-password-123')
  let shouldFail = true
  await page.route('**/auth/v1/**', async route => {
    if (new URL(route.request().url()).pathname.endsWith('/token')) {
      await new Promise(resolve => setTimeout(resolve, 850))
      if (shouldFail) {
        await route.fulfill({ status: 400, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } })
        return
      }
      await route.fulfill({ json: { access_token: 'mock-access-token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'mock-refresh-token', user: fakeUser } })
      return
    }
    await route.fulfill({ json: {} })
  })
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect.')
  await expect(page.locator('.auth-face-back')).toHaveAttribute('aria-hidden', 'true')
  shouldFail = false
  await shot(page, 'button-idle')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForTimeout(200)
  await motionFrame(page, 'button-compress-50')
  await page.waitForTimeout(220)
  await motionFrame(page, 'button-loading')
  await page.waitForTimeout(450)
  await motionFrame(page, 'button-success-0')
  await page.waitForTimeout(190)
  await motionFrame(page, 'button-success-50')
  await page.waitForTimeout(190)
  await motionFrame(page, 'button-success-100')
  await motionFrame(page, 'card-flip-0')
  await page.waitForTimeout(215)
  await motionFrame(page, 'card-flip-45')
  await page.waitForTimeout(215)
  await motionFrame(page, 'card-flip-90')
  await page.waitForTimeout(215)
  await motionFrame(page, 'card-flip-135')
  await page.waitForTimeout(215)
  await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 3000 })
  await motionFrame(page, 'card-flip-180')
  await expect(page.getByText('SIGNED IN')).toBeVisible()
  await expect(page.getByText('Your session is confirmed.')).toBeVisible()
  await shot(page, 'success-confirmed')
  await mockPatientApi(page, 'fictional-user-01')
  await page.getByRole('button', { name: 'Continue to secure setup' }).click()
  await expect(page.getByRole('button', { name: /Get Started/i })).toBeVisible()
})

test('authentication layout fits desktop, tablet, mobile, and reduced motion', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1280, 800], [768, 1024], [390, 844], [360, 800]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
    if (width <= 390) {
      if (width === 390) await shot(page, 'login-mobile')
      const originalScroll = await page.evaluate(() => window.scrollY)
      await page.getByRole('button', { name: 'Create account' }).click()
      await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
      await expect(page.locator('.auth-liquid.is-active')).toHaveCount(0)
      expect(await page.evaluate(() => window.scrollY)).toBe(originalScroll)
      if (width === 390) await shot(page, 'registration-mobile')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('dark')
    await expect(page.locator('html')).toHaveClass(/dark/)
    await page.getByRole('combobox', { name: 'Theme preference' }).selectOption('light')
    await expect(page.locator('html')).not.toHaveClass(/dark/)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  expect(parseFloat(await page.locator('.auth-orb').first().evaluate(el => getComputedStyle(el).animationDuration))).toBeLessThan(0.01)
})

test('locks shell height at full cover and eases it to the incoming form size', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
  const initialHeight = (await page.locator('.auth-face-front').boundingBox())?.height ?? 0
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.locator('.auth-form-panel')).toHaveAttribute('aria-hidden', 'true')
  const coveredHeight = (await page.locator('.auth-flip-inner').boundingBox())?.height ?? 0
  const incomingHeight = (await page.locator('.auth-face-front').boundingBox())?.height ?? 0
  expect(coveredHeight).toBeGreaterThanOrEqual(initialHeight - 1)
  expect(coveredHeight).toBeLessThanOrEqual(incomingHeight + 1)
  await expect(page.locator('.auth-liquid path')).toHaveAttribute('d', /C/)
  await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
  await expect(page.locator('.auth-flip-inner')).not.toHaveAttribute('style', /height/)
})

test('uses one fitted desktop height for sign-in and registration', async ({ page }) => {
  for (const [width, height] of [[1440, 900], [1280, 800], [768, 1024]]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await expect.poll(async () => (await page.locator('.auth-flip-inner').boundingBox())?.height ?? 0).toBe(720)
    const initialShellHeight = (await page.locator('.auth-flip-inner').boundingBox())?.height ?? 0
    const initialDocumentHeight = await page.evaluate(() => document.documentElement.scrollHeight)
    if (height >= 900) expect(initialDocumentHeight).toBeLessThanOrEqual(height)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
    await expect(page.locator('.auth-liquid.is-active')).toHaveCount(0)
    const signupShellHeight = (await page.locator('.auth-flip-inner').boundingBox())?.height ?? 0
    const panelFits = await page.locator('.auth-form-panel').evaluate(el => el.scrollHeight <= el.clientHeight)
    expect(signupShellHeight).toBe(initialShellHeight)
    expect(signupShellHeight).toBe(720)
    expect(panelFits).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(initialDocumentHeight)
  }
  // A reduced effective viewport models desktop browser zoom without changing system settings.
  await page.setViewportSize({ width: 1024, height: 720 })
  await page.goto('/')
  await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.locator('.auth-liquid.is-active')).toHaveCount(0)
  const effectiveViewport = await page.evaluate(() => ({
    viewport: innerHeight,
    document: document.documentElement.scrollHeight,
    formBottom: Math.round(document.querySelector('.auth-form-panel')!.getBoundingClientRect().bottom + window.scrollY),
  }))
  expect(effectiveViewport.document).toBeGreaterThan(effectiveViewport.viewport)
  expect(effectiveViewport.formBottom).toBeLessThanOrEqual(effectiveViewport.document)
})

test('shows the success animation only after a successful Auth response', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
  await mockAuth(page)
  await fillCredentials(page)
  const submit = page.locator('.auth-face-front .auth-submit')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(submit).toHaveClass(/is-loading/)
  await page.waitForFunction(() => document.querySelector('.auth-page')?.getAttribute('data-auth-state') === 'confirming')
  await expect(submit).toHaveClass(/has-success/)
  await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
  await expect(page.getByRole('heading', { name: 'Welcome, Mira.' })).toBeVisible()
  await expect(page.getByText('Your session is confirmed.')).toBeVisible()
  await expect(page.locator('.auth-preview-tools')).toHaveCount(0)
})
