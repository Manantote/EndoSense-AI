import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { localDateKey } from '@/services/apiClient'
import { symptoms } from '@/data/symptoms'
import type { Entry } from '@/types/health'

const empty = (): Entry => ({
  date: localDateKey(new Date()),
  bleeding: null,
  pain: null,
  symptoms: null,
  symptomsConfirmed: null,
  fatigue: null,
  impact: null,
  medication: null,
})

export function CheckInDialog({
  open,
  onClose,
  onSave,
  existing,
}: {
  open: boolean
  onClose: () => void
  onSave: (date: string, changes: Partial<Omit<Entry, 'date'>>) => Promise<void>
  existing?: Entry
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [initial] = useState<Entry>(existing ?? empty)
  const [draft, setDraft] = useState(initial)
  const selected = draft.symptoms ?? []
  const fields = ['pain', 'bleeding', 'symptoms', 'symptomsConfirmed', 'fatigue', 'impact', 'medication'] as const
  const changed = fields.filter(key => JSON.stringify(initial[key] ?? null) !== JSON.stringify(draft[key] ?? null))
  // A confirmation change reinterprets even a byte-identical legacy [].
  if (changed.includes('symptomsConfirmed') && !changed.includes('symptoms')) {
    changed.push('symptoms')
  }
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const update = <K extends keyof Entry>(key: K, value: Entry[K]) =>
    setDraft(previous => ({ ...previous, [key]: value }))

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (saving || !changed.length) return
    setSaving(true)
    setError(null)
    try {
      await onSave(draft.date, Object.fromEntries(changed.map(key => [key, draft[key]])))
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save check-in.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={ref} className="check-dialog" onClose={onClose} onCancel={event => saving ? event.preventDefault() : onClose()} aria-labelledby="check-title">
      <div className="dialog-head">
        <div>
          <p className="eyebrow">A moment for yourself</p>
          <h2 id="check-title">Daily check-in</h2>
          <p>Record only what you know today. Every question is optional.</p>
        </div>
        <button className="icon-button" aria-label="Close check-in" disabled={saving} onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <form onSubmit={event => void handleSubmit(event)}>
        <div className="dialog-scroll" inert={saving}>
          <fieldset>
            <legend>Bleeding level</legend>
            <div className="choice-row">
              {(['None', 'Spotting', 'Light', 'Medium', 'Heavy'] as const).map(value => (
                <button
                  type="button"
                  aria-pressed={draft.bleeding === value}
                  className="choice"
                  key={value}
                  onClick={() => update('bleeding', draft.bleeding === value ? null : value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>
              Pelvic pain{' '}
              <span className="field-value">
                {draft.pain === null ? 'Not answered' : `${draft.pain}/10`}
              </span>
            </legend>
            <div className="pain-input">
              <input
                aria-label="Pelvic pain from zero to ten"
                type="number"
                min="0"
                max="10"
                step="1"
                placeholder="—"
                value={draft.pain ?? ''}
                onChange={event =>
                  update(
                    'pain',
                    event.target.value === ''
                      ? null
                      : Math.min(10, Math.max(0, Number(event.target.value))),
                  )
                }
              />
              <span>out of 10</span>
            </div>
            <div className="range-labels">
              <span>0 · No pain</span>
              <span>10 · Worst imaginable</span>
            </div>
            <button className="text-button" type="button" onClick={() => update('pain', null)}>
              Skip pain question
            </button>
          </fieldset>
          <fieldset>
            <legend>Other symptoms</legend>
            {initial.symptoms?.length === 0 && initial.symptomsConfirmed !== true && draft.symptoms === initial.symptoms && (
              <p>Symptom information unavailable. This older check-in did not confirm whether this question was skipped.</p>
            )}
            <div className="choice-row">
              <button type="button" className="choice" aria-pressed={draft.symptoms === null}
                onClick={() => setDraft(prev => ({ ...prev, symptoms: null, symptomsConfirmed: null }))}>Not answered</button>
              <button type="button" className="choice" aria-pressed={draft.symptoms?.length === 0 && draft.symptomsConfirmed === true}
                onClick={() => setDraft(prev => ({ ...prev, symptoms: [], symptomsConfirmed: true }))}>None of these</button>
              {symptoms.map(value => (
                <button
                  type="button"
                  aria-pressed={selected.includes(value)}
                  className="choice"
                  key={value}
                  onClick={() => {
                    const next = selected.includes(value)
                      ? (selected.length === 1 ? null : selected.filter(item => item !== value))
                      : [...selected, value]
                    setDraft(prev => ({ ...prev, symptoms: next, symptomsConfirmed: next ? true : null }))
                  }}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Fatigue</legend>
            <div className="choice-row">
              {(['None', 'Mild', 'Moderate', 'Severe'] as const).map(value => (
                <button
                  type="button"
                  aria-pressed={draft.fatigue === value}
                  className="choice"
                  key={value}
                  onClick={() => update('fatigue', draft.fatigue === value ? null : value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Impact on daily activities</legend>
            <div className="choice-row">
              {['None', 'A little', 'Some', 'A lot'].map(value => (
                <button
                  type="button"
                  aria-pressed={draft.impact === value}
                  className="choice"
                  key={value}
                  onClick={() => update('impact', draft.impact === value ? null : value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Pain medication</legend>
            <div className="choice-row">
              {(['Yes', 'No', 'Prefer not to answer'] as const).map(value => (
                <button
                  type="button"
                  aria-pressed={draft.medication === value}
                  className="choice"
                  key={value}
                  onClick={() => update('medication', draft.medication === value ? null : value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className="text-xs text-[var(--destructive)]">{error}</p>}
        </div>
        <div className="dialog-actions">
          <span>{changed.length ? 'Changes ready to save' : existing ? 'No changes yet' : 'Choose at least one answer'}</span>
          <button className="primary-button" type="submit" disabled={saving || !changed.length}>
            {saving ? 'Saving…' : 'Confirm and save'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
