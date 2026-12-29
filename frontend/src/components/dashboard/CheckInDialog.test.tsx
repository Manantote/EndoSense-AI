import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { CheckInDialog } from './CheckInDialog'
import { dailyLogDtoToEntry, type DailyLogDto } from '@/services/apiClient'

// jsdom does not implement the native dialog lifecycle.
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) { this.open = true },
  })
})
afterEach(() => {
  cleanup()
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
