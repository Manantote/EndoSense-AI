import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AuthChangeEvent, Session } from '@supabase/supabase-js'
import { supabase } from '@/services/supabase'
import { AuthContext } from '@/providers/auth-context'
const USER_SCOPED_STORAGE_KEYS = ['endosense_onboarding_draft', 'endosense_onboarding_complete']

function clearUserScopedCache() {
  for (const key of USER_SCOPED_STORAGE_KEYS) {
    try {
      window.localStorage.removeItem(key)
      window.sessionStorage.removeItem(key)
    } catch {
      // Storage can be disabled by the browser.
    }
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [lastAuthEvent, setLastAuthEvent] = useState<AuthChangeEvent | null>(null)
  const previousUserId = useRef<string | null>(null)

  useEffect(() => {
    if (!supabase) {
      return
    }

    let active = true
    let receivedEvent = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return
      receivedEvent = true
      setLastAuthEvent(event)
      setSession(nextSession)
      const nextUserId = nextSession?.user.id ?? null
      if (previousUserId.current !== nextUserId && (previousUserId.current !== null || nextUserId !== null)) clearUserScopedCache()
      previousUserId.current = nextUserId
      setLoading(false)
    })

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active || receivedEvent) return
      if (!error) {
        const nextSession = data.session
        setSession(nextSession)
        clearUserScopedCache()
        previousUserId.current = nextSession?.user.id ?? null
      }
      setLoading(false)
    }).catch(() => {
      if (active) setLoading(false)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const expireSession = useCallback((owner: string) => {
    if (previousUserId.current !== owner) return
    previousUserId.current = null
    clearUserScopedCache()
    setSession(null)
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    const owner = previousUserId.current
    if (!owner) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    expireSession(owner)
  }, [expireSession])

  return <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, lastAuthEvent, expireSession, signOut }}>{children}</AuthContext.Provider>
}
