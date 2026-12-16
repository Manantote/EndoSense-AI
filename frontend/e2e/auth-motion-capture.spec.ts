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

async function enablePreview(page: Page, outcome: 'success' | 'failure' = 'success') {
  await page.getByText('Development animation preview').click()
  await page.getByLabel('Enable fictional preview only').check()
  await page.getByLabel('Outcome').selectOption(outcome)
  await page.getByLabel('Email address').fill('fictional@example.test')
  await page.getByRole('textbox', { name: /Password/ }).fill('example-password')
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
    await enablePreview(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
  })

  await record(browser, 'E-card-flip-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await enablePreview(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
    await page.waitForTimeout(250)
  })

  await record(browser, 'F-welcome-to-next-preview-dark', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await chooseTheme(page, 'dark')
    await enablePreview(page)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
    await page.getByRole('button', { name: 'Preview next screen' }).click()
    await expect(page.getByRole('dialog', { name: 'Fictional next screen' })).toBeVisible()
  })

  await record(browser, 'G-failed-auth-recovery-light', async page => {
    await expect(page.locator('.brand-intro')).toHaveCount(0, { timeout: 3000 })
    await enablePreview(page, 'failure')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByRole('alert')).toContainText('Preview: sign-in failed')
    await page.getByLabel('Outcome').selectOption('success')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.locator('.auth-flip-inner')).toHaveAttribute('data-flipped', 'true', { timeout: 4000 })
  })

  await record(browser, 'H-mobile-liquid-dark', async page => {
    await chooseTheme(page, 'dark')
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('textbox', { name: 'Preferred name' })).toBeVisible()
  }, { width: 390, height: 844 })
})
