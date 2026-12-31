import { differenceInCalendarDays, parseISO, eachDayOfInterval, format, subDays } from 'date-fns'
import type { Entry } from '@/types/health'

const dateKey = (day: Date) => format(day, 'yyyy-MM-dd')

export function recentDays(count: number, today = new Date()) {
  return eachDayOfInterval({ start: subDays(today, count - 1), end: today })
}
export function chartPoints(entries: Entry[], count: number, today = new Date()) {
  const byDate = new Map(entries.map(entry => [entry.date, entry]))
  return recentDays(count, today).map(day => ({
    date: dateKey(day), label: format(day, count === 7 ? 'EEE' : 'MMM d'),
    pain: byDate.get(dateKey(day))?.pain ?? null,
  }))
}
export function weeklySummary(entries: Entry[], today = new Date()) {
  const days = recentDays(7, today)
  const keys = new Set(entries.map(entry => entry.date))
  return { days, count: days.filter(day => keys.has(dateKey(day))).length }
}
export function observations(entries: Entry[], today = new Date()) {
  const recent = entries.filter(entry => entry.date >= dateKey(subDays(today, 6)) && entry.date <= dateKey(today))
  const withPain = recent.filter(entry => entry.pain !== null)
  const positivePain = withPain.filter(entry => (entry.pain ?? 0) > 0)
  const missingPain = Math.max(0, 7 - withPain.length)
  const nonBleeding = recent.filter(entry => entry.pain !== null && entry.pain > 0 && entry.bleeding === 'None')
  const lines = [`You logged ${recent.length} of the last 7 days.`]
  if (withPain.length > 0) {
    lines.push(
      `Pain reported on ${positivePain.length} of ${withPain.length} answered ${withPain.length === 1 ? 'day' : 'days'}. ${missingPain} ${missingPain === 1 ? 'day has' : 'days have'} no recorded answer.`,
    )
  }
  if (nonBleeding.length >= 2) lines.push(`Pelvic pain was recorded on ${nonBleeding.length} non-bleeding days.`)
  if (withPain.length < 2) lines.push('More entries are needed to describe pain patterns.')
  return lines
}

export function cycleSummary(start: string, entries: Entry[], today: string, windowStart: string) {
  const day = differenceInCalendarDays(parseISO(today), parseISO(start)) + 1
  if (!Number.isFinite(day) || day < 1) return null
  const from = start < windowStart ? windowStart : start
  const observed = entries.filter(e => e.date >= from && e.date <= today && e.bleeding != null)
  const count = observed.filter(e => e.bleeding !== 'None').length
  const bleeding = observed.length
    ? `${count} recorded bleeding ${count === 1 ? 'day' : 'days'}`
    : 'No bleeding data recorded'
  return { day, coverage: `${bleeding} from ${from} to ${today}` }
}
