import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '@/providers/auth-context'
import { isSupabaseConfigured, supabase } from '@/services/supabase'

export function PasswordReset() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    setNotice('')
    if (password.length < 8) { setFailed(true); setNotice('Choose a password with at least 8 characters.'); return }
    if (password !== confirmation) { setFailed(true); setNotice('The passwords do not match.'); return }
    if (!isSupabaseConfigured || !supabase) { setFailed(true); setNotice('Password reset is unavailable because authentication is not configured.'); return }

    setPending(true)
    setFailed(false)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) { setFailed(true); setNotice('This recovery link is invalid or expired. Request another reset email and try again.'); return }
      setNotice('Your password was updated.')
      window.setTimeout(() => navigate('/onboarding', { replace: true }), 600)
    } catch {
      setFailed(true)
      setNotice('We could not update the password. Check your connection and try again.')
    } finally {
      setPending(false)
      setPassword('')
      setConfirmation('')
    }
  }

  if (loading) return <main className="route-loading" role="status">Checking your recovery link…</main>
  if (!session) return <main className="auth-page"><section className="auth-shell glass auth-form-panel">
    <h1>Recovery link unavailable.</h1><p>This link may have expired. Request a new password reset email.</p><Link className="auth-secondary" to="/auth/recovery">Request another link</Link>
  </section></main>

  return <main className="auth-page"><section className="auth-shell glass auth-form-panel">
    <h1>Choose a new password.</h1><form className="auth-form" onSubmit={submit}>
      <label className="auth-field"><span>New password</span><span className="field-control"><input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={event => setPassword(event.target.value)} /></span></label>
      <label className="auth-field"><span>Confirm new password</span><span className="field-control"><input type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={event => setConfirmation(event.target.value)} /></span></label>
      <button className={`auth-submit ${pending ? 'is-loading' : ''}`} disabled={pending}><span className="submit-label">Update password</span><span className="submit-spinner" aria-hidden="true" /></button>
      {notice && <p className={`auth-notice ${failed ? '' : 'auth-notice-success'}`} role={failed ? 'alert' : 'status'}>{notice}</p>}
    </form>
  </section></main>
}
