import { describe, expect, it } from 'vitest'
import { chartPoints, cycleSummary, observations, weeklySummary } from '@/services/healthAnalytics'
import type { Entry } from '@/types/health'
const today = new Date(2026, 11, 15)
const entry = (date: string, pain: number | null): Entry => ({ date, pain, bleeding: 'None', symptoms: [], fatigue: null, impact: null, medication: null })
describe('health analytics', () => {
  it('keeps missing pain values as gaps and counts logged days from records', () => {
    const entries = [entry('2026-12-15', 0), entry('2026-12-13', 4)]
    expect(chartPoints(entries, 7, today).map(point => point.pain)).toEqual([null, null, null, null, 4, null, 0])
    expect(weeklySummary(entries, today).count).toBe(2)
    expect(observations(entries, today)).toContain(
      'Pain reported on 1 of 2 answered days. 5 days have no recorded answer.',
    )
    expect(observations(entries, today)).not.toEqual(expect.arrayContaining([expect.stringContaining('non-bleeding')]))
  })
})

describe('cycle coverage', () => {
  it('counts calendar dates across daylight saving and leap days', () => {
    for (const [start, end] of [['2026-03-07','2026-03-09'], ['2026-10-31','2026-11-02'], ['2024-02-28','2024-03-01']]) {
      expect(cycleSummary(start, [], end, start)?.day).toBe(3)
      expect(cycleSummary(start, [], start, start)?.day).toBe(1)
      expect(cycleSummary(end, [], start, start)).toBeNull()
    }
  })
  it('labels partial coverage and separates missing answers from explicit none', () => {
    const summary = (rows: Entry[]) => cycleSummary('2026-10-01', rows, '2026-11-09', '2026-10-10')?.coverage
    const row = entry('2026-11-08', null)
    expect(summary([{ ...row, bleeding: null }])).toMatch(/No bleeding data/)
    expect(summary([row])).toMatch(/^0 recorded/)
    expect(summary([{ ...row, bleeding: 'Light' }, { ...row, date: '2026-10-01', bleeding: 'Heavy' }]))
      .toBe('1 recorded bleeding day from 2026-10-10 to 2026-11-09')
  })
})
