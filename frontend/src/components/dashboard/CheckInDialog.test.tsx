import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { CheckInDialog } from './CheckInDialog'
import { createApiClient, dailyLogDtoToEntry, type DailyLogDto } from '@/services/apiClient'

vi.mock('@/services/supabase', () => ({
  supabase: { auth: { getSession: async () => ({
    data: { session: { user: { id: 'fictional' }, access_token: 'test-only' } },
  }) } },
}))

it('sends both fields in the PUT when confirming a legacy empty list', async () => {
  const dto = { log_date: '2026-12-19', symptoms: [], symptoms_confirmed: null } as unknown as DailyLogDto
  const send = vi.fn().mockResolvedValue(new Response(JSON.stringify(dto), { status: 200 }))
  vi.stubGlobal('fetch', send)
  const api = createApiClient('fictional', vi.fn())
  render(<CheckInDialog open existing={dailyLogDtoToEntry(dto)} onClose={vi.fn()}
    onSave={async (day, changes) => { await api.upsertDailyLog(day, changes) }} />)
  fireEvent.click(button('None of these'))
  fireEvent.click(button('Confirm and save'))
  await waitFor(() => expect(send).toHaveBeenCalledTimes(1))
  const [url, init] = send.mock.calls[0]
  expect(String(url)).toContain('/patient/daily-logs/2026-12-19')
  expect(init.method).toBe('PUT')
  expect(JSON.parse(init.body)).toEqual({ symptoms: [], symptoms_confirmed: true })
})

// jsdom does not implement the native dialog lifecycle.
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = true },
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
})

const button = (name: string) => screen.getByRole('button', { name })

it('preserves unanswered symptoms and requires a deliberate selection for none', () => {
  const save = vi.fn()
  render(<CheckInDialog open onClose={vi.fn()} onSave={save} />)
  expect(button('Confirm and save')).toBeDisabled()
  expect(button('Not answered')).toHaveAttribute('aria-pressed', 'true')
  fireEvent.click(button('Bloating'))
  fireEvent.click(button('Bloating'))
  expect(button('Confirm and save')).toBeDisabled()
  fireEvent.click(button('None of these'))
  fireEvent.click(button('Confirm and save'))
  expect(save).toHaveBeenCalledWith(expect.any(String), { symptoms: [], symptomsConfirmed: true })
})

it('shows neutral copy for legacy ambiguous empty symptoms and does not highlight None of these', () => {
  const entry = dailyLogDtoToEntry({ log_date: '2026-12-19', pelvic_pain: 3, symptoms: [], symptoms_confirmed: null } as unknown as DailyLogDto)
  render(<CheckInDialog open existing={entry} onClose={vi.fn()} onSave={vi.fn()} />)
  expect(screen.getByText(/Symptom information unavailable/i)).toBeInTheDocument()
  expect(button('None of these')).toHaveAttribute('aria-pressed', 'false')
})

it.each([{ symptoms: null }, { symptoms: [] }, { symptoms: ['bloating'] }])('preserves symptom state when editing pain only (%j)', ({ symptoms }) => {
  const entry = dailyLogDtoToEntry({ log_date: '2026-12-19', pelvic_pain: 7, symptoms } as DailyLogDto)
  expect(entry.symptoms).toEqual(symptoms?.length ? ['Bloating'] : symptoms)
  const save = vi.fn()
  render(<CheckInDialog open existing={entry} onClose={vi.fn()} onSave={save} />)
  fireEvent.change(screen.getByLabelText('Pelvic pain from zero to ten'), { target: { value: '0' } })
  fireEvent.click(button('Confirm and save'))
  expect(save).toHaveBeenCalledWith(entry.date, { pain: 0 })
})
