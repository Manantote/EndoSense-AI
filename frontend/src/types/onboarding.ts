export type FlowLevel = 'Light' | 'Moderate' | 'Heavy' | ''
export type RegularityOption = 'Yes' | 'No' | 'Sometimes' | ''
export type YesNoPrefer = 'Yes' | 'No' | 'Prefer not to say' | ''
export type YesNo = 'Yes' | 'No' | ''
export type GoalPreference = 'tracking' | 'assessment' | 'both' | ''
export type ResearchConsentDecision = 'granted' | 'declined' | ''

export interface OnboardingData {
  // Consent step
  termsPrivacyAccepted: boolean
  researchConsentDecision: ResearchConsentDecision

  // Basic Information
  fullName: string
  ageOrDob: string
  heightCm: string
  weightKg: string

  // Menstrual History
  firstPeriodAge: string
  lastPeriodDate: string
  periodDurationDays: string
  periodsRegular: RegularityOption
  cycleLengthDays: string
  flowLevel: FlowLevel

  // Health-related Questions
  diagnosedConditions: YesNoPrefer
  diagnosedConditionsDetail: string
  takingMedications: YesNo
  takingMedicationsDetail: string
  familyHistory: YesNoPrefer
  familyHistoryDetail: string
  reproductiveStage: string

  // Goal Selection
  goalPreference: GoalPreference
}

// No assumed clinical defaults: unanswered cycle length and flow stay empty/null.
export const initialOnboardingData: OnboardingData = {
  termsPrivacyAccepted: false,
  researchConsentDecision: '',
  fullName: '',
  ageOrDob: '',
  heightCm: '',
  weightKg: '',
  firstPeriodAge: '',
  lastPeriodDate: '',
  periodDurationDays: '',
  periodsRegular: '',
  cycleLengthDays: '',
  flowLevel: '',
  diagnosedConditions: '',
  diagnosedConditionsDetail: '',
  takingMedications: '',
  takingMedicationsDetail: '',
  familyHistory: '',
  familyHistoryDetail: '',
  reproductiveStage: '',
  goalPreference: '',
}

export type OnboardingStepId =
  | 'welcome'
  | 'about'
  | 'consent'
  | 'basic'
  | 'menstrual'
  | 'health'
  | 'goals'
  | 'review'
  | 'complete'
