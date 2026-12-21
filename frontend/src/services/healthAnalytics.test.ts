import { describe, expect, it } from 'vitest'
import { chartPoints, observations, weeklySummary } from '@/services/healthAnalytics'
import type { Entry } from '@/types/health'
const today = new Date(2026, 11, 15)
const entry = (date: string, pain: number | null): Entry => ({ date, pain, bleeding: 'None', symptoms: [], fatigue: null, impact: null, medication: null })
describe('health analytics', () => {
  it('keeps missing pain values as gaps and counts logged days from records', () => {
    const entries = [entry('2026-12-15', 0), entry('2026-12-13', 4)]
    expect(chartPoints(entries, 7, today).map(point => point.pain)).toEqual([null, null, null, null, 4, null, 0])
    expect(weeklySummary(entries, today).count).toBe(2)
    expect(observations(entries, today)).not.toEqual(expect.arrayContaining([expect.stringContaining('non-bleeding')]))
  })
})
