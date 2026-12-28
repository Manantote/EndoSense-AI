import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApiClient } from './apiClient'

const auth = vi.hoisted(() => ({ getSession: vi.fn(), refreshSession: vi.fn() }))
vi.mock('@/services/supabase', () => ({ supabase: { auth } }))

const session = (id: string) => ({ data: { session: { user: { id }, access_token: 'fictional' } } })
const send = vi.fn()
const expired = vi.fn()
const denied = () => new Response('{}', { status: 401 })

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('fetch', send)
  auth.getSession.mockResolvedValue(session('a'))
  auth.refreshSession.mockResolvedValue(session('a'))
})
afterEach(() => { vi.unstubAllGlobals() })

it('never sends a stale request under another account', async () => {
  auth.getSession.mockResolvedValue(session('b'))
  await expect(createApiClient('a', expired).getMe()).rejects.toMatchObject({ code: 'account_changed' })
  expect(send).not.toHaveBeenCalled()
  expect(expired).not.toHaveBeenCalled()
})

it('never retries a write after an account switch', async () => {
  send.mockImplementation(() => {
    auth.getSession.mockResolvedValue(session('b'))
    return denied()
  })
  await expect(createApiClient('a', expired).updateProfile({ display_name: 'Mira' })).rejects.toMatchObject({ code: 'account_changed' })
  expect(send).toHaveBeenCalledTimes(1)
  expect(auth.refreshSession).not.toHaveBeenCalled()
})

it('shares a refresh and stops after one retry per request', async () => {
  const api = createApiClient('a', expired)
  send.mockImplementation(denied)
  const results = await Promise.allSettled([api.getMe(), api.getProfile()])
  expect(results.map(result => result.status)).toEqual(['rejected', 'rejected'])
  expect(send).toHaveBeenCalledTimes(4)
  expect(auth.refreshSession).toHaveBeenCalledTimes(1)
  expect(expired).not.toHaveBeenCalled()
})

it.each([400, 503])('handles refresh failure %i', async status => {
  send.mockImplementation(denied)
  auth.refreshSession.mockResolvedValue({ error: { status }, data: { session: null } })
  await expect(createApiClient('a', expired).getMe()).rejects.toMatchObject({ code: 'refresh_failed' })
  expect(expired).toHaveBeenCalledTimes(status === 400 ? 1 : 0)
})

it('sends only edited values, including zero, explicit none and deliberate clears', async () => {
  const api = createApiClient('a', expired)
  send.mockImplementation(() => new Response('{}'))
  for (const changes of [{ pain: 0 }, { symptoms: [] }, { symptoms: null }]) {
    await api.upsertDailyLog('2026-12-19', changes)
    expect(JSON.parse(send.mock.lastCall![1].body)).toEqual('pain' in changes ? { pelvic_pain: 0 } : changes)
  }
})
