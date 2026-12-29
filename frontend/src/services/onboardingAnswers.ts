import type { OnboardingData } from '@/types/onboarding'

export function buildQuestionnaireAnswers(data: OnboardingData, completion = false, skipRemaining = false): {
  answers: Record<string, unknown>
  skipped: string[]
} {
  const answers: Record<string, unknown> = {}
  const skipped: string[] = []

  const record = (key: string, value: string | number | null) => {
    if (value === null || value === '') {
      if (completion && skipRemaining) skipped.push(key)
    } else {
      answers[key] = value
    }
  }

  record('menarche_age_years', data.firstPeriodAge.trim() ? Number(data.firstPeriodAge) : null)
  record('last_period_start_date', data.lastPeriodDate.trim() || null)
  record('usual_period_duration_category', data.periodDurationDays.trim() || null)
  record('cycle_regularity', data.periodsRegular.trim() || null)
  if (['Yes', 'Sometimes'].includes(data.periodsRegular)) record('usual_cycle_length_days', data.cycleLengthDays.trim() ? Number(data.cycleLengthDays) : null)
  record('usual_flow', data.flowLevel ? data.flowLevel.toLowerCase() : null)
  record('has_diagnosed_condition', data.diagnosedConditions.trim() || null)
  if (data.diagnosedConditions === 'Yes') record('diagnosed_conditions_detail', data.diagnosedConditionsDetail.trim() || null)
  record('taking_medications', data.takingMedications.trim() || null)
  if (data.takingMedications === 'Yes') record('medications_detail', data.takingMedicationsDetail.trim() || null)
  record('family_history_reproductive', data.familyHistory.trim() || null)

  record('reproductive_stage', data.reproductiveStage.trim() || null)

  // V1 requires nonempty final JSON. The marker does not establish skip intent.
  if (completion && Object.keys(answers).length === 0) {
    answers.onboarding_skipped_all_optional = true
  }
  return { answers, skipped }
}
