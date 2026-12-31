import { useEffect, useRef, useState } from 'react'
import type { PatientApi } from '@/services/apiClient'

type ResearchApi = Pick<PatientApi, 'getResearchStatus' | 'appendConsent'>
const labels = {
  granted: 'Opted in',
  declined: 'Declined',
  withdrawn: 'Withdrawn',
  unanswered: 'No decision recorded',
  unconfirmed: 'No current permission confirmed',
}

export function ResearchSettings({ api }: { api: ResearchApi }) {
  const [decision, setDecision] = useState<keyof typeof labels>()
  const [confirm, setConfirm] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const key = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    void api.getResearchStatus().then(status => {
      if (active && status?.decision in labels) setDecision(status.decision)
      else if (active) setError(true)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [api, attempt])

  async function withdraw() {
    if (pending) return
    setPending(true)
    setConfirm(false)
    key.current ??= crypto.randomUUID()
    try {
      await api.appendConsent({
        purpose: 'research', decision: 'withdrawn', capture_source: 'settings',
        policy_version: 'v1', idempotency_key: key.current,
      })
    } catch {
      // A lost response may still have committed. Recheck before offering a retry.
    }
    try {
      const status = await api.getResearchStatus()
      if (status.decision !== 'withdrawn') throw new Error()
      setDecision(status.decision)
      key.current = null
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="research-heading" className="glass research-settings">
      <h2 id="research-heading">Research participation</h2>
      <p>Participation is optional. Your choice does not affect tracking or report sharing.</p>
      {error ? <div role="alert">
        <p>We couldn’t confirm your current choice. Check again before continuing.</p>
        <button type="button" className="text-button" onClick={() => {
          setError(false)
          setDecision(undefined)
          setAttempt(n => n + 1)
        }}>Check again</button>
      </div> : <>
        <p role="status">{pending ? 'Checking withdrawal…' : decision ? labels[decision] : 'Checking your choice…'}</p>
        {!pending && (decision === 'granted' || decision === 'unconfirmed') && (confirm ? <>
          <p>Withdraw permission for future research use? This does not delete earlier records.</p>
          <button type="button" className="text-button" onClick={() => setConfirm(false)}>Cancel</button>
          <button type="button" className="primary-button" onClick={() => void withdraw()}>Confirm withdrawal</button>
        </> : <button type="button" className="text-button" onClick={() => setConfirm(true)}>Withdraw research consent</button>)}
      </>}
    </section>
  )
}
