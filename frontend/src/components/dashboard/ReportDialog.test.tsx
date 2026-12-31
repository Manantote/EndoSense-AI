import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { ReportDialog } from './ReportDialog'
import type { DailyLogDto } from '@/services/apiClient'

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = true },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = false },
  })
})

afterEach(() => {
  cleanup()
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'close')
})

const makeRow = (overrides: Partial<DailyLogDto>): DailyLogDto => ({
  id: '00000000-0000-4000-8000-000000000001',
  log_date: '2026-12-20',
  pelvic_pain: null,
  bleeding: null,
  fatigue_level: null,
  fatigue: null,
  period_started: null,
  symptoms: null,
  symptoms_confirmed: null,
  daily_impact: null,
  medication_taken: null,
  created_at: '2026-12-20T08:00:00Z',
  updated_at: '2026-12-20T08:00:00Z',
  ...overrides,
})

describe('ReportDialog symptom and pain missing-value semantics', () => {
  it('distinguishes null, legacy empty, confirmed empty, and non-empty symptom arrays', async () => {
    const api = {
      getDailyLogs: vi.fn().mockResolvedValue([
        makeRow({ log_date: '2026-12-20', pelvic_pain: 5, symptoms: ['cramps'], symptoms_confirmed: true }),
        makeRow({ log_date: '2026-12-19', pelvic_pain: 0, symptoms: [], symptoms_confirmed: true }),
        makeRow({ log_date: '2026-12-18', pelvic_pain: null, symptoms: [], symptoms_confirmed: null }),
        makeRow({ log_date: '2026-12-17', pelvic_pain: 3, symptoms: null, symptoms_confirmed: null }),
      ]),
      getCycles: vi.fn().mockResolvedValue([]),
    }

    render(<ReportDialog api={api} cycleText="No cycle recorded yet." onClose={vi.fn()} />)

    expect(await screen.findByText('Cramps')).toBeInTheDocument()
    expect(screen.getByText('No symptoms reported')).toBeInTheDocument()
    expect(screen.getByText('Symptom information unavailable')).toBeInTheDocument()
    const dec17 = screen.getByText('2026-12-17').closest('article')!
    expect(dec17.textContent).toContain('SymptomsNot recorded')
    expect(screen.getByText(/Pain reported on 2 of 3 answered days\. 28 days have no recorded answer\./i)).toBeInTheDocument()
  })

  it('shows no check-in recorded when empty', async () => {
    const api = {
      getDailyLogs: vi.fn().mockResolvedValue([]),
      getCycles: vi.fn().mockResolvedValue([]),
    }
    render(<ReportDialog api={api} cycleText="No cycle recorded yet." onClose={vi.fn()} />)
    expect(await screen.findByText(/No check-in recorded for these dates/i)).toBeInTheDocument()
  })
})
