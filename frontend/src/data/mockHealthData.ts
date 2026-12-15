import { format, subDays } from 'date-fns'
import type { Entry } from '@/types/health'

export const dateKey = (day: Date) => format(day, 'yyyy-MM-dd')
const today = new Date()
const record = (daysAgo: number, pain: number, bleeding: Entry['bleeding'], symptoms: string[]): Entry => ({
  date: dateKey(subDays(today, daysAgo)), bleeding, pain, symptoms,
  fatigue: 'Mild', impact: 'A little', medication: 'No',
})

// Fictional, deliberately incomplete records. Missing days are unknown, never zero pain.
export const initialEntries: Entry[] = [
  record(1, 4, 'None', ['Cramps']), record(2, 3, 'None', ['Bloating']),
  record(3, 5, 'None', ['Cramps', 'Back pain']), record(5, 2, 'None', []),
  record(6, 4, 'None', ['Back pain']), record(8, 3, 'None', ['Bloating']),
  record(10, 5, 'None', ['Cramps']), record(12, 4, 'None', ['Cramps']),
  record(14, 2, 'Light', []), record(15, 2, 'Light', []),
  record(16, 4, 'Medium', ['Cramps']), record(17, 5, 'Medium', ['Cramps']),
  record(18, 3, 'None', ['Bloating']),
  record(22, 4, 'Medium', ['Cramps']), record(24, 2, 'Spotting', []),
]
export const fictionalCycleStart = dateKey(subDays(today, 17))

export const symptoms = ['Cramps', 'Back pain', 'Bloating', 'Painful bowel movements', 'Painful urination', 'Nausea']
