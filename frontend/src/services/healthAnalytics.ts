import { eachDayOfInterval, format, subDays } from 'date-fns'
import type { Entry } from '@/types/health'
import { dateKey } from '@/data/mockHealthData'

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
  const recent = entries.filter(entry => entry.date >= dateKey(subDays(today, 6)))
  const withPain = recent.filter(entry => entry.pain !== null)
  const nonBleeding = recent.filter(entry => entry.pain !== null && entry.pain > 0 && entry.bleeding === 'None')
  const lines = [`You logged ${recent.length} of the last 7 days.`]
  if (withPain.length >= 2) lines.push(`Pain was recorded on ${withPain.length} day${withPain.length === 1 ? '' : 's'} this week.`)
  if (nonBleeding.length >= 2) lines.push(`Pelvic pain was recorded on ${nonBleeding.length} non-bleeding days.`)
  if (withPain.length < 2) lines.push('More entries are needed to describe pain patterns.')
  return lines
}
