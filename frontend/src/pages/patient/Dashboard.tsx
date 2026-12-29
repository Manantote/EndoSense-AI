import { ResearchSettings } from '@/components/dashboard/ResearchSettings'
import { ProfileDialog } from '@/components/dashboard/ProfileDialog'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { useCallback, useEffect, useRef, useState } from 'react'
import { format, subDays } from 'date-fns'
import {
  Activity,
  ArrowRight,
  Bed,
  CalendarDays,
  Check,
  ChevronRight,
  Clock3,
  FileText,
  Heart,
  HeartPulse,
  Moon,
  Plus,
  Sparkles,
  Sun,
} from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { motion, useReducedMotion } from 'motion/react'
import { CheckInDialog } from '@/components/dashboard/CheckInDialog'
import { ReportDialog } from '@/components/dashboard/ReportDialog'
import { Navigation } from '@/components/navigation/Navigation'
import { GlassCard } from '@/components/ui/GlassCard'
import {
  type PatientApi,
  dailyLogDtoToEntry,
  GOAL_LABELS,
  localDateKey,
} from '@/services/apiClient'
import { chartPoints, cycleSummary, observations, weeklySummary } from '@/services/healthAnalytics'
import { useAuth } from '@/providers/auth-context'
import { useTheme } from '@/providers/theme-context'
import type { Entry } from '@/types/health'

function ThemeControl() {
  const { preference, setPreference } = useTheme()
  return (
    <div className="theme-control">
      <Sun size={16} />
      <select
        aria-label="Theme preference"
        value={preference}
        onChange={event => setPreference(event.target.value as 'light' | 'dark' | 'system')}
      >
        <option value="light">Light</option>
        <option value="dark">Dark</option>
        <option value="system">System</option>
      </select>
      <Moon size={15} />
    </div>
  )
}

function TrendChart({ entries }: { entries: Entry[] }) {
  const [period, setPeriod] = useState<7 | 30>(7)
  const points = chartPoints(entries, period)
  const reduceMotion = useReducedMotion()
  const recorded = points.filter(point => point.pain !== null)
  const average = recorded.length
    ? (recorded.reduce((total, point) => total + (point.pain ?? 0), 0) / recorded.length).toFixed(1)
    : null

  return (
    <GlassCard className="trend-card" id="symptoms">
      <div className="card-top">
        <div>
          <p className="eyebrow">SYMPTOM HISTORY</p>
          <h2>Symptom trends</h2>
        </div>
        <div className="period-tabs" role="group" aria-label="Chart period">
          <button aria-pressed={period === 7} onClick={() => setPeriod(7)}>7 days</button>
          <button aria-pressed={period === 30} onClick={() => setPeriod(30)}>30 days</button>
        </div>
      </div>
      <p className="chart-intro">Pelvic pain · recorded entries only</p>
      <div
        className="chart-wrap"
        role="img"
        aria-label={`Pain trend over ${period} days. ${recorded.length} recorded days. ${average ? `Average ${average} out of ten.` : 'No pain values recorded.'}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <defs>
              <linearGradient id="painFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--rose)" stopOpacity={0.26} />
                <stop offset="100%" stopColor="var(--rose)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 6" />
            <XAxis dataKey="label" tick={{ fill: 'var(--muted-text)', fontSize: 11 }} axisLine={false} tickLine={false} interval={period === 7 ? 0 : 5} />
            <YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tick={{ fill: 'var(--muted-text)', fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{ background: 'var(--solid-card)', border: '1px solid var(--soft-border)', borderRadius: 12, color: 'var(--ink)' }}
              formatter={(value) => [`${value}/10`, 'Pain']}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.date ?? ''}
            />
            <Area
              isAnimationActive={!reduceMotion}
              type="linear"
              dataKey="pain"
              connectNulls={false}
              stroke="var(--rose)"
              strokeWidth={2.6}
              fill="url(#painFill)"
              dot={{ r: 3, fill: 'var(--rose)', strokeWidth: 0 }}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="chart-footer">
        <span><span className="legend-dot" /> Recorded pain</span>
        <span>
          {recorded.length} of {period} days with pain values
          {average ? ` · Avg ${average}/10` : ''}
        </span>
      </div>
    </GlassCard>
  )
}

function useFeed<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    load().then(value => {
      if (active) setData(value)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [load, attempt])
  return { data, setData, failed, retry: () => {
    setFailed(false)
    setAttempt(n => n + 1)
  } }
}

function FeedNotice({ label, feed }: {
  label: string
  feed: { failed: boolean; retry: () => void }
}) {
  return feed.failed ? (
    <div role="alert">
      <p>Could not load {label}.</p>
      <button className="primary-button" type="button" onClick={feed.retry}>Retry {label}</button>
    </div>
  ) : <p role="status">Loading {label}...</p>
}

export function Dashboard({ apiClient }: { apiClient: PatientApi }) {
  const { user } = useAuth()
  const [date, setDate] = useState(() => localDateKey(new Date()))
  useEffect(() => {
    const refresh = () => {
      if (!document.querySelector('dialog[open]')) setDate(localDateKey(new Date()))
    }
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return <DailyDashboard key={`${user?.id}-${date}`} apiClient={apiClient} date={date} refreshDay={setDate} />
}

function DailyDashboard({ apiClient, date, refreshDay }: {
  apiClient: PatientApi
  date: string
  refreshDay: (day: string) => void
}) {
  const { user } = useAuth()
  const [checkOpen, setCheckOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [profileSaved, setProfileSaved] = useState(false)
  useEffect(() => {
    if (!profileSaved) return
    const timer = window.setTimeout(() => setProfileSaved(false), 3500)
    return () => window.clearTimeout(timer)
  }, [profileSaved])
  const [cycleDateInput, setCycleDateInput] = useState('')
  const [cycleSaving, setCycleSaving] = useState(false)
  const [cycleMessage, setCycleMessage] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const checkTriggerRef = useRef<HTMLButtonElement>(null)
  const reduced = useReducedMotion()

  const today = new Date()
  const todayStr = date
  const hello = today.getHours() < 12 ? 'Good morning' : today.getHours() < 17 ? 'Good afternoon' : 'Good evening'

  const from = localDateKey(subDays(new Date(`${date}T12:00:00`), 30))
  const yesterday = localDateKey(subDays(new Date(`${date}T12:00:00`), 1))
  const account = useFeed(useCallback(async () => {
    const result = await apiClient.getProfile()
    if (result.user_id !== user?.id) throw new Error('Account changed')
    return result
  }, [apiClient, user?.id]))
  const openProfile = () => {
    setProfileSaved(false)
    setProfileOpen(true)
  }
  const logs = useFeed(useCallback(async () =>
    (await apiClient.getDailyLogs({ from, to: todayStr, limit: 31 })).map(dailyLogDtoToEntry),
  [apiClient, from, todayStr]))
  const cycleFeed = useFeed(useCallback(() => apiClient.getCycles(12), [apiClient]))
  const devices = useFeed(useCallback(() => apiClient.getWearables({
    from: yesterday, to: todayStr, limit: 10,
  }), [apiClient, yesterday, todayStr]))
  const profile = account.data
  const entries = logs.data ?? []
  const cycles = cycleFeed.data ?? []
  const wearables = devices.data ?? []

  const save = async (date: string, changes: Partial<Omit<Entry, 'date'>>) => {
    const updated = await apiClient.upsertDailyLog(date, changes)
    const mapped = dailyLogDtoToEntry(updated)
    logs.setData(previous => [...(previous ?? []).filter(item => item.date !== mapped.date), mapped])
    setSaved(true)
    window.setTimeout(() => setSaved(false), 3500)
  }

  const handleRecordCycle = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!cycleDateInput) return
    setCycleSaving(true)
    setCycleMessage(null)
    try {
      const created = await apiClient.createCycle({ start_date: cycleDateInput })
      cycleFeed.setData(prev => [created, ...(prev ?? []).filter(c => c.id !== created.id)].sort((a, b) => b.start_date.localeCompare(a.start_date)))
      setCycleDateInput('')
      setCycleMessage('Cycle start saved.')
    } catch (err) {
      setCycleMessage(err instanceof Error ? err.message : 'Could not save cycle start.')
    } finally {
      setCycleSaving(false)
    }
  }

  const closeCheckIn = () => {
    setCheckOpen(false)
    refreshDay(localDateKey(new Date()))
    requestAnimationFrame(() => checkTriggerRef.current?.focus())
  }

  const displayName =
    profile?.display_name ||
    (typeof user?.user_metadata?.preferred_name === 'string' ? user.user_metadata.preferred_name : '') ||
    'there'
  const avatarLetter = (displayName[0] || 'E').toUpperCase()

  const current = entries.find(entry => entry.date === todayStr)
  const latestPain = entries.slice().sort((a, b) => b.date.localeCompare(a.date)).find(entry => entry.pain !== null)
  const week = weeklySummary(entries)

  const latestCycle = cycles[0] ?? null
  const summary = latestCycle ? cycleSummary(latestCycle.start_date, entries, todayStr, from) : null
  const dayOfCycle = summary?.day ?? null
  const coverage = logs.data ? summary?.coverage : 'Bleeding data unavailable'
  const cycleText = !cycleFeed.data ? 'Cycle records unavailable.'
    : summary ? `Cycle day ${summary.day}. ${coverage}.`
    : latestCycle ? 'Check the recorded start date.' : 'No cycle start date recorded yet.'

  const latestSleep = wearables.find(w => w.sleep_minutes !== null) ?? null
  const latestHr = wearables.find(w => w.resting_hr_bpm !== null) ?? null


  return (
    <div className="dashboard-shell">
      <div className="ambient" aria-hidden="true" />
      <a className="skip-link" href="#main">Skip to main content</a>
      <div className="dashboard-layout">
        <Navigation onProfile={profile ? openProfile : undefined} />
        <main id="main" className="main-content">
          <header className="dashboard-header" id="overview">
            <div>
              <div className="breadcrumb">
                My health <ChevronRight size={13} /> <strong>Overview</strong>
                {profile?.goal_preference && (
                  <>
                    {' '}· <span>{GOAL_LABELS[profile.goal_preference]}</span>
                  </>
                )}
              </div>
              <h1>{hello}, {displayName}<span className="rose-dot">.</span></h1>
              <p>Here&apos;s your health at a glance.</p>
            </div>
            <div className="header-tools">
              <div className="date-chip"><CalendarDays size={16} />{format(today, 'EEEE, d MMMM')}</div>
              <ThemeControl />
              <SignOutButton placement="mobile" />
              <button type="button" className="avatar" aria-label="Edit profile" title="Edit profile"
                aria-haspopup="dialog" disabled={!profile} onClick={openProfile}>{avatarLetter}</button>
            </div>
          </header>

          {!profile && <GlassCard><FeedNotice label="profile" feed={account} /></GlassCard>}
            <motion.div
              className="dashboard-grid"
              initial={reduced ? false : { opacity: 0, y: 9 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              {profile?.goal_preference === 'assessment' && <HistoricalAssessment />}
              {!logs.data ? (
                <GlassCard className="check-hero"><div className="hero-content">
                  <FeedNotice label="daily logs" feed={logs} />
                </div></GlassCard>
              ) : <section className="check-hero" aria-labelledby="check-hero-title">
                <div className="hero-lines" aria-hidden="true" />
                <div className="hero-content">
                  <div className="hero-kicker"><span className="hero-sun">✳</span> TODAY’S CHECK-IN</div>
                  <h2 id="check-hero-title">How are you feeling<br />today?</h2>
                  <p>A minute to record your symptoms.</p>
                  <button ref={checkTriggerRef} className="hero-button" onClick={() => {
                    const now = localDateKey(new Date())
                    if (now !== todayStr) refreshDay(now)
                    else setCheckOpen(true)
                  }}>
                    {current ? 'Edit today’s entry' : 'Start check-in'}
                    <ArrowRight size={18} />
                  </button>
                  <div className="hero-status">
                    <span className={`status-dot ${current ? 'done' : ''}`} />
                    {current ? 'Today’s check-in saved' : 'No check-in recorded today'}
                  </div>
                </div>
                <svg className="hero-botanical" aria-hidden="true" viewBox="0 0 220 250" fill="none">
                  <path d="M106 252C118 214 120 174 111 139C104 108 99 69 121 18" />
                  <path d="M113 163C79 150 54 129 31 89M116 196C147 181 166 158 183 128" />
                  <path d="M104 114C68 104 50 77 54 46C87 49 106 73 104 114ZM119 89C145 74 160 45 157 17C129 23 113 46 119 89ZM91 148C55 153 24 134 12 104C45 97 77 115 91 148ZM132 184C163 180 192 154 200 125C168 126 144 145 132 184Z" />
                </svg>
              </section>}

              <GlassCard className="cycle-card" id="cycle">
                <div className="card-top">
                  <div>
                    <p className="eyebrow">YOUR CYCLE</p>
                    <h2>Cycle overview</h2>
                  </div>
                  <span className="small-icon"><CalendarDays size={17} /></span>
                </div>
                {!cycleFeed.data ? <FeedNotice label="cycle records" feed={cycleFeed} /> : <>
                {dayOfCycle !== null && latestCycle ? (
                  <div className="cycle-middle">
                    <div
                      className="cycle-ring"
                      style={{ background: 'var(--jade)' }}
                      role="img"
                      aria-label={`Day ${dayOfCycle} since the recorded cycle start`}
                    >
                      <div className="cycle-inner"><span>DAY</span><strong>{dayOfCycle}</strong><span>since start</span></div>
                    </div>
                    <div className="cycle-side">
                      <div><span className="cycle-dot rose" /> <strong>{coverage}</strong></div>
                      <div><span className="cycle-dot green" /> <small>Started {latestCycle.start_date}</small></div>
                    </div>
                  </div>
                ) : (
                  <p className="chart-intro">{cycleText}</p>
                )}
                <form onSubmit={event => void handleRecordCycle(event)} className="flex flex-wrap items-center gap-2 mt-3">
                  <input
                    type="date"
                    max={todayStr}
                    aria-label="Log a cycle start date"
                    value={cycleDateInput}
                    onChange={e => setCycleDateInput(e.target.value)}
                    className="h-9 px-3 rounded-lg border border-[var(--soft-border)] bg-[var(--surface)] text-xs text-[var(--ink)]"
                  />
                  <button
                    type="submit"
                    disabled={cycleSaving || !cycleDateInput}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#173f35] text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Plus size={14} /> {cycleSaving ? 'Saving…' : 'Log start'}
                  </button>
                </form>
                {cycleMessage && <p className="text-xs mt-1">{cycleMessage}</p>}
                <div className="cycle-note"><Clock3 size={15} /><span>Based on recorded dates only</span></div>
                </>}
              </GlassCard>

              <div className="metric-row" id="metrics">
                {logs.data && (
                <GlassCard className="metric-card">
                  <div className="metric-head"><span className="metric-icon rose-bg"><Heart size={19} /></span><span>Latest entry</span></div>
                  <p>Pelvic pain</p>
                  <div className="metric-value">{latestPain?.pain ?? '—'}<small>{latestPain ? '/10' : ''}</small></div>
                  <div className="metric-foot">
                    {latestPain
                      ? `Recorded ${latestPain.date === todayStr ? 'today' : format(new Date(`${latestPain.date}T12:00:00`), 'd MMM')}`
                      : 'No pain value recorded'}
                  </div>
                </GlassCard>

                )}
                {!devices.data ? (
                  <GlassCard className="metric-card"><FeedNotice label="wearable data" feed={devices} /></GlassCard>
                ) : <>
                <GlassCard className="metric-card">
                  <div className="metric-head"><span className="metric-icon lavender-bg"><Bed size={19} /></span><span>{latestSleep ? latestSleep.provider : 'Wearable'}</span></div>
                  <p>Sleep</p>
                  <div className="metric-value">
                    {latestSleep && latestSleep.sleep_minutes !== null ? (
                      <>
                        {Math.floor(latestSleep.sleep_minutes / 60)}<small>h</small> {latestSleep.sleep_minutes % 60}<small>m</small>
                      </>
                    ) : (
                      '—'
                    )}
                  </div>
                  <div className="metric-foot">
                    {latestSleep ? `Imported ${latestSleep.log_date}` : 'No recent measurement'}
                  </div>
                </GlassCard>

                <GlassCard className="metric-card">
                  <div className="metric-head"><span className="metric-icon sage-bg"><HeartPulse size={19} /></span><span>{latestHr ? latestHr.provider : 'Wearable'}</span></div>
                  <p>Resting heart rate</p>
                  <div className="metric-value">
                    {latestHr && latestHr.resting_hr_bpm !== null ? (
                      <>
                        {latestHr.resting_hr_bpm} <small>bpm</small>
                      </>
                    ) : (
                      '—'
                    )}
                  </div>
                  <div className="metric-foot">
                    {latestHr ? `Imported ${latestHr.log_date}` : 'No recent measurement'}
                  </div>
                </GlassCard>
                </>}
              </div>

              {logs.data && <>
              <TrendChart entries={entries} />

              <div className="right-stack">
                <GlassCard className="weekly-card">
                  <div className="card-top">
                    <div>
                      <p className="eyebrow">CHECK-IN RHYTHM</p>
                      <h2>Weekly tracking</h2>
                    </div>
                    <span className="week-count">{week.count}/7</span>
                  </div>
                  <div className="week-days">
                    {week.days.map(day => {
                      const logged = entries.some(entry => entry.date === localDateKey(day))
                      const isToday = localDateKey(day) === todayStr
                      return (
                        <div className={`week-day ${isToday ? 'today' : ''}`} key={localDateKey(day)}>
                          <span>{format(day, 'EEE')}</span>
                          <div className={logged ? 'logged' : ''} title={logged ? 'Check-in logged' : 'No check-in recorded'}>
                            {logged ? <Check size={14} /> : format(day, 'd')}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <p>{week.count} check-ins recorded this week. Blank days have no entry.</p>
                </GlassCard>

                <GlassCard className="observations-card">
                  <div className="card-top">
                    <div>
                      <p className="eyebrow">RECORDED PATTERNS</p>
                      <h2>Observations</h2>
                    </div>
                    <span className="small-icon"><Activity size={17} /></span>
                  </div>
                  <ul>
                    {observations(entries).map(line => (
                      <li key={line}><span className="observation-mark" />{line}</li>
                    ))}
                  </ul>
                </GlassCard>
              </div>

              </>}
              {profile?.goal_preference === 'both' && <HistoricalAssessment />}

              <GlassCard className="report-card" id="reports">
                <div className="report-art"><FileText size={28} strokeWidth={1.4} /><span /></div>
                <div>
                  <p className="eyebrow">FOR YOUR NEXT CONVERSATION</p>
                  <h2>Your health summary</h2>
                  <p>Review check-ins, cycle dates and a printable summary.</p>
                </div>
                <button className="report-button" onClick={() => setReportOpen(true)}>
                  View history &amp; report <ArrowRight size={17} />
                </button>
              </GlassCard>
            </motion.div>

          <ResearchSettings api={apiClient} />
          <footer className="dashboard-footer">
            <span>EndoSense AI · Authenticated account</span>
            <span>For monitoring only. This is not a diagnosis or medical advice.</span>
          </footer>
        </main>
      </div>
      {saved && <div className="save-toast" role="status"><Check size={18} /> Today’s entry saved to your account</div>}
      {profileOpen && profile && <ProfileDialog profile={profile} api={apiClient}
        onClose={() => setProfileOpen(false)}
        onSaved={updated => {
          account.setData(updated)
          setProfileOpen(false)
          setProfileSaved(true)
        }} />}
      {profileSaved && <div className="save-toast" role="status"><Check size={18} />Profile saved</div>}
      {checkOpen && <CheckInDialog open={checkOpen} onClose={closeCheckIn} onSave={save} existing={current} />}
      {reportOpen && <ReportDialog api={apiClient} cycleText={cycleText} onClose={() => setReportOpen(false)} />}
    </div>
  )
}

function HistoricalAssessment() {
  return (
    <GlassCard className="report-card">
      <div className="report-art" aria-hidden="true"><Sparkles size={26} /><span /></div>
      <div>
        <p className="eyebrow">SYMPTOM HISTORY</p>
        <h2>Historical assessment</h2>
        <p id="history-status">This optional questionnaire is not available yet.</p>
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold focus-visible:outline-2">How it works</summary>
          <ol className="mt-2 list-decimal pl-5 space-y-1">
            <li>When available, share your symptom history without waiting for daily check-ins.</li>
            <li>Review your answers before submitting.</li>
          </ol>
          <p>You can use daily tracking independently. Opening this preview saves no answers.</p>
        </details>
      </div>
      <button type="button" className="report-button disabled:opacity-70" aria-describedby="history-status" disabled>
        Start questionnaire
      </button>
    </GlassCard>
  )
}
