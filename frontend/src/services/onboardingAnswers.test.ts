import { expect, test } from 'vitest'
import { initialOnboardingData as blank } from '@/types/onboarding'
import { buildQuestionnaireAnswers as build } from './onboardingAnswers'

test('blank drafts and completions imply neither a negative nor a skip', () => {
  expect(build(blank)).toEqual({ answers: {}, skipped: [] })
  expect(build(blank, true)).toEqual({ answers: { onboarding_skipped_all_optional: true }, skipped: [] })
})

test('explicit skips apply to unanswered visible questions only', () => {
  const data: typeof blank = { ...blank, diagnosedConditions: 'No', diagnosedConditionsDetail: 'discard', takingMedications: 'Yes' }
  const { answers, skipped } = build(data, true, true)
  expect(answers).toEqual({ has_diagnosed_condition: 'No', taking_medications: 'Yes' })
  expect(skipped).toContain('medications_detail')
  expect(skipped).not.toContain('diagnosed_conditions_detail')
  expect(skipped).not.toContain('usual_cycle_length_days')
  expect(skipped).not.toContain('has_diagnosed_condition')
  expect(build(data, false, true).skipped).toEqual([])
})
