import type { Page } from '@playwright/test'

export async function mockPatientApi(page: Page, id: string, completed = false) {
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname
    const account = { user_id: id, onboarding_status: completed ? 'completed' : 'not_started' }
    if (path.endsWith('/consents/research/current')) return route.fulfill({ json: { decision: 'unanswered', eligible: false } })
    if (path.endsWith('/me')) return route.fulfill({ json: account })
    if (path.endsWith('/profile')) return route.fulfill({ json: { ...account, display_name: 'Mira' } })
    if (path.endsWith('/onboarding')) return route.fulfill({ json: { exists: false } })
    await route.fulfill({ json: [] })
  })
}
