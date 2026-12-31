import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { differenceInCalendarDays, parseISO, subDays } from 'date-fns'
import { X } from 'lucide-react'
import { dailyLogDtoToEntry, localDateKey, type CycleDto, type DailyLogDto, type PatientApi } from '@/services/apiClient'
import type { Entry } from '@/types/health'
import './History.css'

const pageSize = 12
const sections = { summary: 'Summary', daily: 'Daily history', cycles: 'Cycle history' }
type Section = keyof typeof sections
type Range = { from: string; to: string }
type Result = { logs: DailyLogDto[]; cycles: CycleDto[]; more: boolean }
type Api = Pick<PatientApi, 'getDailyLogs' | 'getCycles'>

function formatSymptoms(entry: Entry): string {
  if (entry.symptoms == null) return 'Not recorded'
  if (entry.symptoms.length > 0) return entry.symptoms.join(', ')
  return entry.symptomsConfirmed === true ? 'No symptoms reported' : 'Symptom information unavailable'
}

function CheckInRecord({ row }: { row: DailyLogDto }) {
  const entry = dailyLogDtoToEntry(row)
  const answers = [
    ['Pain', entry.pain == null ? null : `${entry.pain}/10`],
    ['Bleeding', entry.bleeding],
    ['Symptoms', formatSymptoms(entry)],
    ['Fatigue', entry.fatigue ?? row.fatigue],
    ['Daily impact', entry.impact],
    ['Medication', entry.medication],
    ['Period started', row.period_started == null ? null : row.period_started ? 'Yes' : 'No'],
  ]
  return <article className="history-entry">
    <h3><time dateTime={entry.date}>{entry.date}</time></h3>
    <dl>{answers.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? 'Not recorded'}</dd></div>)}</dl>
  </article>
}

function Records({ api, section, range, page, move }: {
  api: Api; section: Section; range: Range; page: number; move: (page: number) => void
}) {
  const [result, setResult] = useState<Result>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const summary = section === 'summary'
  const offset = page * pageSize
  const days = differenceInCalendarDays(parseISO(range.to), parseISO(range.from)) + 1

  useEffect(() => {
    let active = true
    async function read(): Promise<Result> {
      if (section === 'cycles') {
        const rows = await api.getCycles(pageSize + 1, offset)
        return { cycles: rows.slice(0, pageSize), logs: [], more: rows.length > pageSize }
      }
      const rows = await api.getDailyLogs(summary ? { ...range, limit: days } : { limit: pageSize + 1, offset })
      return { logs: summary ? rows : rows.slice(0, pageSize), cycles: [], more: !summary && rows.length > pageSize }
    }
    read().then(data => { if (active) setResult(data) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [api, section, range, offset, summary, days, attempt])

  if (failed) return <div role="alert">Could not load these records. <button type="button" className="text-button"
    onClick={() => { setFailed(false); setAttempt(n => n + 1) }}>Retry</button></div>
  if (!result) return <p role="status">Loading records...</p>
  const { logs, cycles, more } = result
  const pain = logs.flatMap(row => row.pelvic_pain == null ? [] : [row.pelvic_pain])
  const painPositive = pain.filter(score => score > 0).length
  const painMissing = Math.max(0, days - pain.length)
  const answered = logs.filter(row => row.bleeding != null)
  const bleeding = answered.filter(row => row.bleeding !== 'none')
  return <>
    {summary && <section className="history-summary">
      <h3>Health summary</h3>
      <p>{range.from} through {range.to}</p>
      <strong>{logs.length} of {days} days logged</strong>
      <p>{pain.length
        ? `Pain reported on ${painPositive} of ${pain.length} answered ${pain.length === 1 ? 'day' : 'days'}. ${painMissing} ${painMissing === 1 ? 'day has' : 'days have'} no recorded answer. Average recorded pain ${(pain.reduce((a, b) => a + b, 0) / pain.length).toFixed(1)}/10.`
        : `No pain ratings recorded. ${days} ${days === 1 ? 'day has' : 'days have'} no recorded answer.`}</p>
      <p>{answered.length ? `Bleeding reported on ${bleeding.length} of ${answered.length} ${answered.length === 1 ? 'day' : 'days'} with an answer` : 'No bleeding answers recorded'}</p>
      <p>Missing answers are excluded. This summary describes your entries and cannot diagnose a condition.</p>
      {logs.length > 0 && <button type="button" className="primary-button" onClick={() => window.print()}>Print or save PDF</button>}
    </section>}
    {!logs.length && !cycles.length && <p role="status">{summary ? 'No check-in recorded for these dates.' : 'No records on this page.'}</p>}
    {logs.map(row => <CheckInRecord key={row.log_date} row={row} />)}
    {cycles.map(row => <article className="history-entry" key={row.id}>
      <h3>Started {row.start_date}</h3>
      <p>{row.end_date ? 'Ended ' + row.end_date : 'End date not recorded'}</p>
      <p>Flow: {row.flow ?? 'Not recorded'}</p>
      {row.notes && <p>{row.notes}</p>}
    </article>)}
    {!summary && <div className="history-pages">
      <button disabled={!page} onClick={() => move(page - 1)}>Newer</button>
      <span role="status">Page {page + 1}</span>
      <button disabled={!more} onClick={() => move(page + 1)}>Older</button>
    </div>}
  </>
}

export function ReportDialog({ api, cycleText, onClose }: { api: Api; cycleText: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const [section, setSection] = useState<Section>('summary')
  const [page, setPage] = useState(0)
  const today = localDateKey(new Date())
  const [range, setRange] = useState({ from: localDateKey(subDays(new Date(), 30)), to: today })
  const [draft, setDraft] = useState(range)
  const tooLong = differenceInCalendarDays(parseISO(draft.to), parseISO(draft.from)) >= 366
  const key = [section, page, range.from, range.to].join('/')
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0
    if (section !== 'summary') scroll.current?.focus()
  }, [key, section])

  return <dialog ref={ref} className="check-dialog history-sheet" aria-labelledby="history-title"
    onCancel={event => { event.preventDefault(); onClose() }}>
    <div className="dialog-head">
      <div><p className="eyebrow">YOUR RECORDS</p><h2 id="history-title">History and reports</h2></div>
      <button className="icon-button" aria-label="Close report" onClick={onClose}><X size={20} /></button>
    </div>
    <div className="history-options" role="group" aria-label="Choose records">
      {(Object.keys(sections) as Section[]).map(item => <button key={item} aria-pressed={item === section}
        onClick={() => { setSection(item); setPage(0) }}>{sections[item]}</button>)}
    </div>
    <div className="dialog-scroll" ref={scroll} tabIndex={-1} role="region" aria-label={sections[section]}>
      {section === 'summary' && <form className="history-range" onSubmit={event => {
        event.preventDefault()
        if (!tooLong) setRange(draft)
      }}>
        <label>From<input type="date" required max={draft.to || today} value={draft.from}
          onChange={event => setDraft({ ...draft, from: event.target.value })} /></label>
        <label>Through<input type="date" required min={draft.from} max={today} value={draft.to}
          onChange={event => setDraft({ ...draft, to: event.target.value })} /></label>
        <button type="submit" className="primary-button" disabled={tooLong}>Apply dates</button>
        {tooLong && <p role="alert">Choose up to 366 days.</p>}
      </form>}
      {section === 'summary' && <aside className="history-entry">
        <h3>Cycle overview as of {today}</h3>
        <p>{cycleText}</p>
      </aside>}
      <Records key={key} api={api} section={section} page={page} range={range} move={setPage} />
    </div>
  </dialog>
}
