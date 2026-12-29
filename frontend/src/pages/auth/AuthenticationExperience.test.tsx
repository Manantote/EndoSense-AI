import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { App } from '@/App'

const authMock = vi.hoisted(() => ({
  currentSession: null as unknown,
  listener: undefined as ((event: string, session: unknown) => void) | undefined,
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  resend: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('@/services/supabase', () => ({
  supabase: { auth: authMock },
  isSupabaseConfigured: true,
}))

const apiMock = vi.hoisted(() => ({
  getMe: vi.fn(),
  getProfile: vi.fn(),
  updateProfile: vi.fn(),
  getResearchStatus: vi.fn().mockResolvedValue({ decision: 'unanswered', eligible: false }),
  getOnboardingDraft: vi.fn(),
  saveOnboardingDraft: vi.fn(),
  completeOnboarding: vi.fn(),
  getDailyLogs: vi.fn(),
  upsertDailyLog: vi.fn(),
  getCycles: vi.fn(),
  createCycle: vi.fn(),
  getWearables: vi.fn(),
}))

vi.mock('@/services/apiClient', async importOriginal => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>()
  return {
    ...actual,
    createApiClient: () => apiMock,
  }
})

function sessionFor(id = 'fictional-user') {
  return { access_token: 'mock-access-token', token_type: 'bearer', expires_in: 3600, expires_at: Date.now() / 1000 + 3600, refresh_token: 'mock-refresh-token', user: { id, email: 'fictional@example.test', user_metadata: { preferred_name: 'Mira' } } }
}

function publishSession(session: unknown) {
  authMock.currentSession = session
  authMock.listener?.('SIGNED_IN', session)
}

describe('Supabase authentication flows', () => {
  beforeEach(() => {
    authMock.currentSession = null
    authMock.listener = undefined
    authMock.getSession.mockResolvedValue({ data: { session: null }, error: null })
    authMock.onAuthStateChange.mockImplementation((listener: (event: string, session: unknown) => void) => {
      authMock.listener = listener
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    authMock.signInWithPassword.mockReset()
    authMock.signUp.mockReset()
    authMock.resetPasswordForEmail.mockReset()
    authMock.resend.mockReset()
    authMock.updateUser.mockReset()
    authMock.signOut.mockReset().mockImplementation(async () => { publishSession(null); return { error: null } })
    apiMock.getMe.mockReset().mockResolvedValue({ user_id: 'fictional-user', email: 'fictional@example.test', role: 'authenticated', onboarding_status: 'not_started', onboarding_step: null, goal_preference: null, profile_exists: false })
    apiMock.getOnboardingDraft.mockReset().mockResolvedValue({ exists: false, current_step: null, questionnaire_version: null, schema_version: null, answers: {}, skipped_question_ids: [], goal_preference: null, updated_at: null })
    apiMock.saveOnboardingDraft.mockReset().mockResolvedValue({ exists: true, current_step: 'about', questionnaire_version: 'v1', schema_version: 'v1', answers: {}, skipped_question_ids: [], goal_preference: null, updated_at: null })
    apiMock.getProfile.mockReset().mockResolvedValue({ user_id: 'fictional-user', display_name: 'Mira', date_of_birth: null, age_years: 25, height_cm: null, weight_kg: null, timezone: 'Asia/Kolkata', goal_preference: 'both', onboarding_status: 'completed', onboarding_step: 'complete', onboarding_version: 'v1', onboarding_completed_at: '2026-12-22T08:00:00Z', created_at: '2026-12-22T08:00:00Z', updated_at: '2026-12-22T08:00:00Z' })
    apiMock.getDailyLogs.mockReset().mockResolvedValue([])
    apiMock.getCycles.mockReset().mockResolvedValue([])
    apiMock.getWearables.mockReset().mockResolvedValue([])
    history.pushState({}, '', '/auth/sign-in')
    localStorage.clear()
    sessionStorage.clear()
  })
  afterEach(cleanup)

  function restoreSetup() {
    history.pushState({}, '', '/onboarding')
    authMock.getSession.mockResolvedValue({ data: { session: sessionFor() }, error: null })
    render(<App />)
  }

  it('blocks an incompatible saved version without resaving it', async () => {
    apiMock.getOnboardingDraft.mockResolvedValueOnce({ exists: true, questionnaire_version: 'legacy' })
    restoreSetup()
    await screen.findByText('Saved setup needs review')
    expect(apiMock.saveOnboardingDraft).not.toHaveBeenCalled()
  })

  it('queues checkpoints and uses the last confirmed revision', async () => {
    let finish!: (value: unknown) => void
    apiMock.saveOnboardingDraft.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    restoreSetup()
    fireEvent.click(await screen.findByRole('button', { name: /Get Started/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }))
    expect(screen.getByRole('progressbar', { name: 'Onboarding' })).toHaveAttribute('aria-valuetext', 'Step 2 of 7')
    expect(localStorage.getItem('endosense_onboarding_draft')).toBeNull()
    expect(sessionStorage.getItem('endosense_onboarding_draft')).toBeNull()
    expect(apiMock.saveOnboardingDraft).toHaveBeenCalledTimes(1)
    expect(apiMock.saveOnboardingDraft).toHaveBeenCalledWith(expect.objectContaining({
      step: 'about', expected_updated_at: null,
    }))
    finish({ updated_at: '2026-12-19T09:00:00Z' })
    await waitFor(() => expect(apiMock.saveOnboardingDraft).toHaveBeenLastCalledWith(
      expect.objectContaining({ step: 'consent', expected_updated_at: '2026-12-19T09:00:00Z' }),
    ))
  })

  it('reconciles a lost completion response without a second submission', async () => {
    apiMock.getOnboardingDraft.mockResolvedValueOnce({
      exists: true, questionnaire_version: 'v1', schema_version: 'v1', current_step: 'review', goal_preference: 'both',
      answers: { draft_terms_privacy_accepted: true, draft_display_name: 'Mira' },
    })
    apiMock.completeOnboarding.mockReset().mockRejectedValueOnce(new TypeError('response lost'))
    restoreSetup()
    const submit = await screen.findByRole('button', { name: 'Submit' })
    apiMock.getMe.mockResolvedValueOnce({ user_id: 'fictional-user', onboarding_status: 'completed' })
    fireEvent.click(submit)
    await screen.findAllByRole('button', { name: 'Go to Dashboard' })
    expect(apiMock.completeOnboarding).toHaveBeenCalledTimes(1)
  })

  it('keeps edits on token renewal and clears them on account switch', async () => {
    apiMock.getOnboardingDraft.mockResolvedValueOnce({ exists: true, questionnaire_version: 'v1', schema_version: 'v1', current_step: 'basic', answers: {} })
    restoreSetup()
    fireEvent.change(await screen.findByDisplayValue('Mira'), { target: { value: 'Edited name' } })
    act(() => authMock.listener?.('TOKEN_REFRESHED', sessionFor()))
    expect(screen.getByDisplayValue('Edited name')).toBeInTheDocument()
    expect(apiMock.getOnboardingDraft).toHaveBeenCalledTimes(1)
    apiMock.getMe.mockResolvedValueOnce({ user_id: 'other', onboarding_status: 'not_started' })
    act(() => publishSession(sessionFor('other')))
    expect(screen.queryByDisplayValue('Edited name')).toBeNull()
    expect(await screen.findByRole('button', { name: /Get Started/i })).toBeInTheDocument()
  })

  it('ignores a delayed draft from a previous account', async () => {
    let finish!: (draft: unknown) => void
    apiMock.getOnboardingDraft.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    restoreSetup()
    await waitFor(() => expect(apiMock.getOnboardingDraft).toHaveBeenCalled())
    apiMock.getMe.mockResolvedValueOnce({ user_id: 'other', onboarding_status: 'not_started' })
    act(() => publishSession(sessionFor('other')))
    await screen.findByRole('button', { name: /Get Started/i })
    await act(async () => finish({ exists: true, questionnaire_version: 'v1', schema_version: 'v1', current_step: 'basic', answers: {} }))
    expect(screen.getByRole('button', { name: /Get Started/i })).toBeInTheDocument()
  })

  it('blocks mismatched accounts and unavailable drafts until retry succeeds', async () => {
    apiMock.getMe.mockResolvedValueOnce({ user_id: 'other', onboarding_status: 'completed' })
    apiMock.getOnboardingDraft.mockRejectedValueOnce(new Error())
    restoreSetup()
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }))
    await screen.findByText(/retry before continuing/i)
    expect(apiMock.saveOnboardingDraft).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    await screen.findByRole('button', { name: /Get Started/i })
  })

  it('prevents duplicate logout and lets the user retry on failure', async () => {
    let finish!: (result: unknown) => void
    authMock.signOut.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
    restoreSetup()
    const button = await screen.findByRole('button', { name: 'Sign out' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(button).toBeDisabled()
    expect(authMock.signOut).toHaveBeenCalledTimes(1)
    finish({ error: new Error() })
    fireEvent.click(await screen.findByRole('button', { name: 'Retry sign out' }))
    await screen.findByLabelText('Email address')
    expect(location.pathname).toBe('/auth/sign-in')
  })

  it('signs in, animates only with a session, and routes to database-backed onboarding', async () => {
    authMock.signInWithPassword.mockImplementation(async () => {
      const session = sessionFor()
      publishSession(session)
      return { data: { session, user: session.user }, error: null }
    })
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Email address'), 'fictional@example.test')
    await user.type(screen.getByLabelText('Password'), 'fictional-password-123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('heading', { name: 'Welcome, Mira.' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue to secure setup' }))
    expect(await screen.findByRole('button', { name: /Get Started/i })).toBeInTheDocument()
    expect(authMock.signInWithPassword).toHaveBeenCalledWith({ email: 'fictional@example.test', password: 'fictional-password-123' })
  })

  it('does not show success for incorrect credentials', async () => {
    authMock.signInWithPassword.mockResolvedValue({ data: { session: null, user: null }, error: { code: 'invalid_credentials', status: 400 } })
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Email address'), 'fictional@example.test')
    await user.type(screen.getByLabelText('Password'), 'incorrect-password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
    expect(document.querySelector('.auth-face-back')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('shows a safe network failure and does not authenticate', async () => {
    authMock.signInWithPassword.mockRejectedValue(new TypeError('fetch failed'))
    const user = userEvent.setup()
    render(<App />)
    await user.type(screen.getByLabelText('Email address'), 'fictional@example.test')
    await user.type(screen.getByLabelText('Password'), 'fictional-password-123')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/connection problem/i)
    expect(document.querySelector('.auth-face-back')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('prevents duplicate submissions while a sign-in request is pending', async () => {
    let resolveRequest: ((value: unknown) => void) | undefined
    authMock.signInWithPassword.mockImplementation(() => new Promise(resolve => { resolveRequest = resolve }))
    render(<App />)
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'fictional@example.test' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'fictional-password-123' } })
    const form = screen.getByLabelText('Password').closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    await waitFor(() => expect(authMock.signInWithPassword).toHaveBeenCalledTimes(1))
    resolveRequest?.({ data: { session: null, user: null }, error: { code: 'invalid_credentials' } })
  })

  it('requests recovery and resends verification through mocked Auth responses', async () => {
    authMock.resetPasswordForEmail.mockResolvedValue({ data: {}, error: null })
    authMock.resend.mockResolvedValue({ data: {}, error: null })
    const user = userEvent.setup()
    history.pushState({}, '', '/auth/recovery')
    render(<App />)
    await screen.findByRole('heading', { name: 'Reset your password.' })
    await user.type(screen.getByLabelText('Email address'), 'fictional@example.test')
    await user.click(screen.getByRole('button', { name: /Send reset link/ }))
    await waitFor(() => expect(authMock.resetPasswordForEmail).toHaveBeenCalled())
    expect(await screen.findByText(/password reset email will arrive/i)).toBeInTheDocument()
    expect(authMock.resetPasswordForEmail).toHaveBeenCalledWith('fictional@example.test', { redirectTo: expect.stringMatching(/\/auth\/reset-password$/) })

    cleanup()
    history.pushState({}, '', '/auth/verify')
    render(<App />)
    await screen.findByRole('heading', { name: 'Verify your email.' })
    await user.type(screen.getByLabelText('Email address'), 'fictional@example.test')
    await user.click(screen.getByRole('button', { name: 'Resend verification email' }))
    expect(authMock.resend).toHaveBeenCalledWith(expect.objectContaining({ type: 'signup', email: 'fictional@example.test' }))
  })

  it.each([
    ['getDailyLogs', 'daily logs'],
    ['getWearables', 'wearable data'],
    ['getCycles', 'cycle records'],
    ['getProfile', 'profile'],
  ] as const)('isolates %s failures and retries only that section', async (method, label) => {
    const session = sessionFor()
    authMock.currentSession = session
    authMock.getSession.mockResolvedValue({ data: { session }, error: null })
    apiMock.getMe.mockResolvedValue({ user_id: 'fictional-user', onboarding_status: 'completed' })
    apiMock[method].mockRejectedValueOnce(new Error('private upstream details'))
    history.pushState({}, '', '/dashboard')
    render(<App />)
    const retry = await screen.findByRole('button', { name: 'Retry ' + label })
    expect(screen.queryByText(/private upstream details/)).toBeNull()
    if (method === 'getDailyLogs') {
      expect(screen.queryByRole('button', { name: 'Start check-in' })).toBeNull()
      expect(screen.getByText('Cycle overview')).toBeInTheDocument()
    } else {
      expect(screen.getByRole('button', { name: 'Start check-in' })).toBeEnabled()
    }
    fireEvent.click(retry)
    await waitFor(() => expect(apiMock[method]).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('button', { name: 'Start check-in' })).toBeEnabled()
    for (const key of ['getDailyLogs', 'getWearables', 'getCycles', 'getProfile'] as const) {
      if (key !== method) expect(apiMock[key]).toHaveBeenCalledTimes(1)
    }
  })

  it('discards a pending profile save when the signed-in account changes', async () => {
    const proto = HTMLDialogElement.prototype
    const original = ['showModal', 'close'].map(key => Object.getOwnPropertyDescriptor(proto, key))
    Object.defineProperties(proto, {
      showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
      close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
    })
    try {
      let finish!: (profile: unknown) => void
      apiMock.updateProfile.mockReturnValueOnce(new Promise(resolve => { finish = resolve }))
      apiMock.getMe.mockResolvedValue({ user_id: 'fictional-user', onboarding_status: 'completed' })
      restoreSetup()
      await waitFor(() => expect(screen.getByRole('button', { name: 'Edit profile' })).toBeEnabled())
      fireEvent.click(screen.getByRole('button', { name: 'Edit profile' }))
      fireEvent.change(screen.getByLabelText('Preferred name'), { target: { value: 'First draft' } })
      fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
      expect(apiMock.updateProfile).toHaveBeenCalledWith({ display_name: 'First draft' })
      apiMock.getMe.mockResolvedValue({ user_id: 'other', onboarding_status: 'completed' })
      apiMock.getProfile.mockResolvedValue({ user_id: 'other', display_name: 'Second account' })
      act(() => publishSession(sessionFor('other')))
      await screen.findByRole('heading', { name: /Second account/ })
      await act(async () => finish({ user_id: 'fictional-user', display_name: 'First draft' }))
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('heading', { name: /Second account/ })).toBeInTheDocument()
      expect(screen.queryByText('Profile saved')).toBeNull()
    } finally {
      cleanup()
      ;['showModal', 'close'].forEach((key, i) => {
        if (original[i]) Object.defineProperty(proto, key, original[i])
        else Reflect.deleteProperty(proto, key)
      })
    }
  })

  it('restores sessions, protects routes, and clears prototype user cache on logout', async () => {
    const session = sessionFor()
    authMock.currentSession = session
    authMock.getSession.mockResolvedValue({ data: { session }, error: null })
    apiMock.getMe.mockResolvedValue({ user_id: 'fictional-user', email: 'fictional@example.test', role: 'authenticated', onboarding_status: 'completed', onboarding_step: 'complete', goal_preference: 'both', profile_exists: true })
    history.pushState({}, '', '/dashboard')
    localStorage.setItem('endosense_onboarding_complete', 'true')
    render(<App />)
    expect(await screen.findByRole('heading', { name: /Mira/i })).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument()
    expect(localStorage.getItem('endosense_onboarding_complete')).toBeNull()
  })

  it('shows expired callback links without granting access', async () => {
    history.pushState({}, '', '/auth/callback?error=access_denied')
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'This link could not be confirmed.' })).toBeInTheDocument()
  })

  it('updates the password only from an established recovery session', async () => {
    const session = sessionFor()
    authMock.currentSession = session
    authMock.getSession.mockResolvedValue({ data: { session }, error: null })
    authMock.updateUser.mockResolvedValue({ data: { user: session.user }, error: null })
    history.pushState({}, '', '/auth/reset-password')
    const user = userEvent.setup()
    render(<App />)
    await user.type(await screen.findByLabelText('New password'), 'new-fictional-password')
    await user.type(screen.getByLabelText('Confirm new password'), 'new-fictional-password')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByText('Your password was updated.')).toBeInTheDocument()
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'new-fictional-password' })
  })
})
