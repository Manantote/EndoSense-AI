import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { ResearchSettings } from './ResearchSettings'

afterEach(cleanup)

it('cancels without writing, then confirms withdrawal against the current status', async () => {
  const api = {
    getResearchStatus: vi.fn().mockResolvedValueOnce({ decision: 'granted', eligible: true })
      .mockResolvedValue({ decision: 'withdrawn', eligible: false }),
    appendConsent: vi.fn().mockRejectedValue(new Error('response lost')),
  }
  render(<ResearchSettings api={api} />)
  fireEvent.click(await screen.findByText('Withdraw research consent'))
  fireEvent.click(screen.getByText('Cancel'))
  expect(api.appendConsent).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('Withdraw research consent'))
  fireEvent.click(screen.getByText('Confirm withdrawal'))
  await screen.findByText('Withdrawn')
  expect(api.appendConsent).toHaveBeenCalledWith(expect.objectContaining({
    decision: 'withdrawn', purpose: 'research', policy_version: 'v1', capture_source: 'settings',
  }))
  expect(api.appendConsent).toHaveBeenCalledTimes(1)
})

it('does not report success when the decision cannot be confirmed', async () => {
  const api = { getResearchStatus: vi.fn().mockRejectedValue(new Error()), appendConsent: vi.fn() }
  render(<ResearchSettings api={api} />)
  await screen.findByText('Check again')
  expect(screen.queryByText('Withdrawn')).toBeNull()
  expect(api.appendConsent).not.toHaveBeenCalled()
})
