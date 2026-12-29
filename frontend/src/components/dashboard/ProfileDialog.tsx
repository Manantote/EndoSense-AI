import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { GOAL_LABELS, localDateKey, type PatientApi, type ProfileDto } from '@/services/apiClient'
import './ProfileDialog.css'

type Props = {
  profile: ProfileDto
  api: Pick<PatientApi, 'updateProfile'>
  onClose: () => void
  onSaved: (profile: ProfileDto) => void
}

const numeric = (value: string) => value === '' ? null : Number(value)

export function ProfileDialog({ profile, api, onClose, onSaved }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState(profile.display_name ?? '')
  const [dobMode, setDobMode] = useState(Boolean(profile.date_of_birth))
  const [dob, setDob] = useState(profile.date_of_birth ?? '')
  const [age, setAge] = useState(String(profile.age_years ?? ''))
  const [height, setHeight] = useState(String(profile.height_cm ?? ''))
  const [weight, setWeight] = useState(String(profile.weight_kg ?? ''))
  const [goal, setGoal] = useState<string>(profile.goal_preference ?? '')
  const [zone, setZone] = useState(profile.timezone ?? '')
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [zones] = useState(() => [...new Set([
    Intl.DateTimeFormat().resolvedOptions().timeZone, profile.timezone, 'UTC',
    ...(Intl.supportedValuesOf?.('timeZone') ?? []),
  ])].filter(Boolean).map(item => <option key={item} value={item!}>{item}</option>))

  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  const fields = {
    display_name: name.trim() || null,
    date_of_birth: dobMode ? dob || null : null,
    age_years: dobMode ? null : numeric(age),
    height_cm: numeric(height),
    weight_kg: numeric(weight),
    goal_preference: goal || null,
    timezone: zone || null,
  }
  const changes = Object.fromEntries(Object.entries(fields).filter(([key, value]) =>
    value !== (profile[key as keyof typeof fields] ?? null)))
  const dirty = Object.keys(changes).length > 0

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!dirty || saving) return
    setSaving(true)
    setFailed(false)
    try {
      const updated = await api.updateProfile(changes)
      if (updated.user_id !== profile.user_id) throw new Error('Account changed')
      if (ref.current?.open) onSaved(updated)
    } catch {
      setSaving(false)
      setFailed(true)
    }
  }

  return (
    <dialog ref={ref} className="check-dialog profile-sheet" aria-labelledby="profile-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose() }}>
      <form onSubmit={submit} autoComplete="off" aria-busy={saving}>
        <div className="dialog-head">
          <div>
            <p className="eyebrow">ACCOUNT SETTINGS</p>
            <h2 id="profile-title">My profile</h2>
            <p>Changes apply to your account only.</p>
          </div>
          <button className="icon-button" type="button" disabled={saving} onClick={onClose} aria-label="Close profile"><X size={20} /></button>
        </div>
        <div className="dialog-scroll">
          <fieldset disabled={saving}>
            <legend>Dashboard preferences</legend>
            <label>Preferred name
              <input value={name} maxLength={80} required pattern=".*\S.*" onChange={e => setName(e.target.value)} />
            </label>
            <label>My goal
              <select value={goal} onChange={e => setGoal(e.target.value)}>
                <option value="">No preference</option>
                {Object.entries(GOAL_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </label>
            <p>Changing your goal leaves your research choice unchanged.</p>
          </fieldset>
          <fieldset disabled={saving}>
            <legend>Personal details</legend>
            <p>Optional. Clear a value to remove it when you save.</p>
            <div className="profile-pair">
              <label>Age format
                <select value={dobMode ? 'dob' : 'age'} onChange={e => setDobMode(e.target.value === 'dob')}>
                  <option value="age">Age in years</option>
                  <option value="dob">Date of birth</option>
                </select>
              </label>
              {dobMode ? <label>Date of birth
                <input type="date" min="1900-01-01" max={localDateKey(new Date())} value={dob} onChange={e => setDob(e.target.value)} />
              </label> : <label>Age (years)
                <input type="number" min="10" max="120" value={age} onChange={e => setAge(e.target.value)} />
              </label>}
            </div>
            {((dobMode && profile.age_years != null) || (!dobMode && profile.date_of_birth)) &&
              <p role="status">Saving will remove your stored {dobMode ? 'age' : 'date of birth'}.</p>}
            <div className="profile-pair">
              <label>Height (cm)
                <input type="number" min="90" max="240" step="0.01" value={height} onChange={e => setHeight(e.target.value)} />
              </label>
              <label>Weight (kg)
                <input type="number" min="25" max="250" step="0.01" value={weight} onChange={e => setWeight(e.target.value)} />
              </label>
            </div>
            <label>Profile time zone
              <select value={zone} onChange={e => setZone(e.target.value)}>
                <option value="">Unspecified</option>
                {zones}
              </select>
            </label>
            <p>Daily check-ins follow your device’s local date.</p>
          </fieldset>
        </div>
        {failed && <p role="alert">Could not confirm your changes. Check your connection and try again.</p>}
        <div className="dialog-actions">
          <button type="button" className="text-button" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" className="primary-button" disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </dialog>
  )
}
