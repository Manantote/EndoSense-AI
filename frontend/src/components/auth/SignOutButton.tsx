import { useRef, useState } from 'react'
import { LoaderCircle, LogOut } from 'lucide-react'
import { useAuth } from '@/providers/auth-context'

export function SignOutButton({ placement = 'inline' }: { placement?: 'inline' | 'sidebar' | 'mobile' | 'welcome' }) {
  const { signOut } = useAuth()
  const lock = useRef(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const label = pending ? 'Signing out…' : failed ? 'Retry sign out' : 'Sign out'
  const Icon = pending ? LoaderCircle : LogOut

  async function handleSignOut() {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setFailed(false)
    try {
      await signOut()
    } catch {
      setFailed(true)
    } finally {
      lock.current = false
      setPending(false)
    }
  }

  return (
    <div className={`session-action session-${placement}`}>
      <button
        type="button"
        className={placement === 'sidebar' ? 'nav-item' : 'session-button'}
        aria-label={placement === 'mobile' ? `${label} of EndoSense` : label}
        title={label}
        disabled={pending}
        aria-busy={pending}
        onClick={() => void handleSignOut()}
      >
        <Icon size={18} aria-hidden="true" className={pending ? 'session-spinner' : undefined} />
        <span>{label}</span>
      </button>
      {failed && <p className="session-error" role="alert">Sign-out failed. You’re still signed in. Check your connection and retry.</p>}
    </div>
  )
}
