import { mockPatientApi } from './patient-api'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const output = 'screenshots/auth/recordings'
const temporaryVideoDir = '/private/tmp/endo-auth-recording-buffer'

async function record(browser: Browser, name: string, run: (page: Page) => Promise<void>, viewport = { width: 1440, height: 900 }) {
  await mkdir(output, { recursive: true })
  await mkdir(temporaryVideoDir, { recursive: true })
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir: temporaryVideoDir, size: viewport },
  })
  const page = await context.newPage()
  await page.goto('/')
  await run(page)
  const video = page.video()
  await context.close()
  if (video) await video.saveAs(`${output}/${name}.webm`)
}

async function chooseTheme(page: Page, theme: 'light' | 'dark') {
  await page.getByRole('combobox', { name: 'Theme preference' }).selectOption(theme)
}

async function mockAuth(page: Page, outcome: 'success' | 'failure' = 'success') {
  await page.route('**/auth/v1/**', async route => {
    if (new URL(route.request().url()).pathname.endsWith('/token')) {
      await new Promise(resolve => setTimeout(resolve, 850))
      if (outcome === 'failure') {
        await route.fulfill({ status: 400, json: { code: 'invalid_credentials', message: 'Invalid login credentials' } })
        return
      }
      await route.fulfill({ json: { access_token: 'mock-access-token', token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'mock-refresh-token', user: { id: 'fictional-user-01', aud: 'authenticated', role: 'authenticated', email: 'fictional@example.test', app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: { preferred_name: 'Mira' }, created_at: '2026-01-01T00:00:00Z' } } })
      return
    }
    await route.fulfill({ json: {} })
  })
}

async function fillCredentials(page: Page) {
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.locator('input[name="password"]').fill('fictional-password-123')
}

test('records the authentication motion review set', async ({ browser }) => {
  test.setTimeout(120_000)
  await record(browser, 'A-entrance-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await page.waitForTimeout(250)
  })

  await record(browser, 'B-signin-to-signup-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
  })

  await record(browser, 'C-signup-to-signin-dark', async page => {
    await page.goto('/auth/sign-up')
    await chooseTheme(page, 'dark')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible()
  })

  await record(browser, 'D-button-loading-and-check-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await mockAuth(page)
    await fillCredentials(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
  })

  await record(browser, 'E-card-flip-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await mockAuth(page)
    await fillCredentials(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
    await page.waitForTimeout(250)
  })

  await record(browser, 'F-welcome-to-secure-setup-dark', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await chooseTheme(page, 'dark')
    await mockAuth(page)
    await fillCredentials(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
    await mockPatientApi(page, 'fictional-user-01')
    await page.getByRole('button', { name: 'Continue to secure setup' }).click()
    await expect(page.getByRole('button', { name: /Get Started/i })).toBeVisible()
  })

  await record(browser, 'G-failed-auth-recovery-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await mockAuth(page, 'failure')
    await fillCredentials(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toContainText('Email or password is incorrect.')
    await page.unrouteAll()
    await mockAuth(page)
    await page.locator('input[name="password"]').fill('fictional-password-123')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
  })

  await record(browser, 'H-mobile-liquid-dark', async page => {
    await chooseTheme(page, 'dark')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
  }, { width: 390, height: 844 })
})
