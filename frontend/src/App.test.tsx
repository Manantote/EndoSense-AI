import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '@/App'

vi.mock('@/services/supabase', () => ({ supabase: null, isSupabaseConfigured: false }))

describe('Botanical Liquid Glass authentication shell', () => {
  afterEach(cleanup)
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    history.pushState({}, '', '/')
  })

  it('opens sign-in for first-time visitors', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toBeInTheDocument()
    expect(screen.getByLabelText('Password')).toBeInTheDocument()
  })

  it('offers registration with explicit privacy acknowledgement and separate research choice', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Preferred name' })).toBeInTheDocument(), { timeout: 2000 })
    expect(screen.getByRole('checkbox', { name: /I agree to the privacy terms/i })).toBeInTheDocument()
    expect(screen.getByText(/Research participation is optional and separate/i)).toBeInTheDocument()
  })

  it('does not let local completion flags grant access to patient routes', () => {
    localStorage.setItem('endosense_onboarding_complete', 'true')
    history.pushState({}, '', '/dashboard')
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Start check-in' })).not.toBeInTheDocument()
  })
})
