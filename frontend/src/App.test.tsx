import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { App } from '@/App'

describe('EndoSense onboarding and dashboard integration', () => {
  afterEach(() => {
    cleanup()
  })

  beforeEach(() => {
    window.localStorage.clear()
    window.sessionStorage.clear()
    window.history.pushState({}, '', '/')
  })

  it('redirects a first-time user to the onboarding welcome screen', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /Welcome to\s*EndoSense!/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Get Started/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/onboarding')
  })

  it('renders the existing dashboard directly when onboarding is already complete', () => {
    window.localStorage.setItem('endosense_onboarding_complete', 'true')
    render(<App />)
    expect(screen.getByText(/Anaya/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start check-in/ })).toBeInTheDocument()
    expect(screen.getByText(/For monitoring only/)).toBeInTheDocument()
  })

  it('supports navigating, preserving answers, reviewing, and completing onboarding to reach the dashboard', async () => {
    const user = userEvent.setup()
    render(<App />)

    // Screen 1 -> Screen 2
    await user.click(screen.getByRole('button', { name: /Get Started/i }))
    expect(screen.getByRole('heading', { name: /About EndoSense/i })).toBeInTheDocument()

    // Screen 2 -> Screen 3
    await user.click(screen.getByRole('button', { name: /Next/i }))
    expect(screen.getByRole('heading', { name: /basic information/i })).toBeInTheDocument()

    // Validation blocks empty submit
    await user.click(screen.getByRole('button', { name: /Next/i }))
    expect(screen.getByText(/Please enter your name/i)).toBeInTheDocument()

    // Fill Basic Info
    await user.type(screen.getByLabelText(/^Name/i), 'Anaya')
    await user.type(screen.getByLabelText(/Age or Date of Birth/i), '25')
    await user.type(screen.getByLabelText(/Height/i), '162')
    await user.type(screen.getByLabelText(/Weight/i), '54')
    await user.click(screen.getByRole('button', { name: /Next/i }))

    // Screen 4: Menstrual History — test Back preserves Basic Info
    expect(screen.getByRole('heading', { name: /menstrual history/i })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: /Back/i })[0])
    expect(screen.getByLabelText(/^Name/i)).toHaveValue('Anaya')
    await user.click(screen.getByRole('button', { name: /Next/i }))

    // Fill Menstrual History
    await user.type(screen.getByLabelText(/Age at first period/i), '12')
    await user.type(screen.getByLabelText(/When did your last period start/i), '2026-12-01')
    await user.selectOptions(screen.getByLabelText(/How long does your period last/i), '5 days')
    await user.selectOptions(screen.getByLabelText(/Are your periods regular/i), 'Yes')
    await user.click(screen.getByRole('button', { name: /Next/i }))

    // Screen 5: Health Questions
    expect(screen.getByRole('heading', { name: /health-related questions/i })).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'No' })[0])
    await user.click(screen.getByRole('button', { name: /Next/i }))

    // Screen 6: Review displays entered answers
    expect(screen.getByRole('heading', { name: /Review your information/i })).toBeInTheDocument()
    expect(screen.getByText('Anaya')).toBeInTheDocument()
    expect(screen.getByText('162 cm')).toBeInTheDocument()
    expect(screen.getByText('54 kg')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Submit/i }))

    // Screen 7: Completion -> Dashboard
    expect(await screen.findByRole('heading', { name: /You're all set!/i })).toBeInTheDocument()
    const dashboardButtons = screen.getAllByRole('button', { name: /^Go to Dashboard$/i })
    await user.click(dashboardButtons[dashboardButtons.length - 1])
    expect(await screen.findByRole('button', { name: /Start check-in/ })).toBeInTheDocument()
    expect(window.localStorage.getItem('endosense_onboarding_complete')).toBe('true')
  })
})
