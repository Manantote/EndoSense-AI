export type FlowLevel = 'Light' | 'Moderate' | 'Heavy' | ''
export type RegularityOption = 'Yes' | 'No' | 'Sometimes' | ''
export type YesNoPrefer = 'Yes' | 'No' | 'Prefer not to say' | ''
export type YesNo = 'Yes' | 'No' | ''

export interface OnboardingData {
  // Screen 3: Basic Information
  fullName: string
  ageOrDob: string
  heightCm: string
  weightKg: string

  // Screen 4: Menstrual History
  firstPeriodAge: string
  lastPeriodDate: string
  periodDurationDays: string
  periodsRegular: RegularityOption
  cycleLengthDays: string
  flowLevel: FlowLevel

  // Screen 5: Health-related Questions
  diagnosedConditions: YesNoPrefer
  diagnosedConditionsDetail: string
  takingMedications: YesNo
  takingMedicationsDetail: string
  familyHistory: YesNoPrefer
  familyHistoryDetail: string
  reproductiveStage: string
}

export const initialOnboardingData: OnboardingData = {
  fullName: '',
  ageOrDob: '',
  heightCm: '',
  weightKg: '',
  firstPeriodAge: '',
  lastPeriodDate: '',
  periodDurationDays: '',
  periodsRegular: '',
  cycleLengthDays: '28',
  flowLevel: 'Moderate',
  diagnosedConditions: '',
  diagnosedConditionsDetail: '',
  takingMedications: '',
  takingMedicationsDetail: '',
  familyHistory: '',
  familyHistoryDetail: '',
  reproductiveStage: '',
}

export type OnboardingStepId =
  | 'welcome'
  | 'about'
  | 'basic'
  | 'menstrual'
  | 'health'
  | 'review'
  | 'complete'
