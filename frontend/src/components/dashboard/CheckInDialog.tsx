import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { localDateKey } from '@/services/apiClient'
import { symptoms } from '@/data/mockHealthData'
import type { Entry } from '@/types/health'

const empty = (): Entry => ({
  date: localDateKey(new Date()),
  bleeding: null,
  pain: null,
  symptoms: [],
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
  onSave: (entry: Entry) => Promise<void>
  existing?: Entry
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState<Entry>(existing ?? empty)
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
    setSaving(true)
    setError(null)
    try {
      await onSave(draft)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save check-in.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={ref} className="check-dialog" onClose={onClose} onCancel={onClose} aria-labelledby="check-title">
      <div className="dialog-head">
        <div>
          <p className="eyebrow">A moment for yourself</p>
          <h2 id="check-title">Daily check-in</h2>
          <p>Record only what you know today. Every question is optional.</p>
        </div>
        <button className="icon-button" aria-label="Close check-in" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <form onSubmit={event => void handleSubmit(event)}>
        <div className="dialog-scroll">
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
            <div className="choice-row">
              {symptoms.map(value => (
                <button
                  type="button"
                  aria-pressed={draft.symptoms.includes(value)}
                  className="choice"
                  key={value}
                  onClick={() =>
                    update(
                      'symptoms',
                      draft.symptoms.includes(value)
                        ? draft.symptoms.filter(item => item !== value)
                        : [...draft.symptoms, value],
                    )
                  }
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
          <span>Saved securely to your account</span>
          <button className="primary-button" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Confirm and save'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
