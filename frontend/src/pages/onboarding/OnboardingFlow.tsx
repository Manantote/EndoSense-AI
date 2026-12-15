import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { WelcomeStep } from '@/components/onboarding/steps/WelcomeStep'
import { AboutStep } from '@/components/onboarding/steps/AboutStep'
import { BasicInfoStep } from '@/components/onboarding/steps/BasicInfoStep'
import { MenstrualHistoryStep } from '@/components/onboarding/steps/MenstrualHistoryStep'
import { HealthQuestionsStep } from '@/components/onboarding/steps/HealthQuestionsStep'
import { ReviewStep } from '@/components/onboarding/steps/ReviewStep'
import { CompleteStep } from '@/components/onboarding/steps/CompleteStep'
import {
  loadOnboardingDraft,
  saveOnboardingDraft,
  submitOnboardingData,
} from '@/services/onboardingStorage'
import {
  initialOnboardingData,
  type OnboardingData,
  type OnboardingStepId,
} from '@/types/onboarding'

export function OnboardingFlow() {
  const navigate = useNavigate()
  const [step, setStep] = useState<OnboardingStepId>('welcome')
  const [data, setData] = useState<OnboardingData>(() => ({
    ...initialOnboardingData,
    ...(loadOnboardingDraft() ?? {}),
  }))
  const [errors, setErrors] = useState<Partial<Record<keyof OnboardingData, string>>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleChange = <K extends keyof OnboardingData>(
    field: K,
    value: OnboardingData[K],
  ) => {
    setData(prev => {
      const next = { ...prev, [field]: value }
      saveOnboardingDraft(next)
      return next
    })
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }))
    }
  }

  const validateBasic = (): boolean => {
    const nextErrors: Partial<Record<keyof OnboardingData, string>> = {}
    if (!data.fullName.trim()) nextErrors.fullName = 'Please enter your name.'
    if (!data.ageOrDob.trim()) nextErrors.ageOrDob = 'Please enter your age or date of birth.'
    if (!data.heightCm.trim()) nextErrors.heightCm = 'Please enter your height.'
    if (!data.weightKg.trim()) nextErrors.weightKg = 'Please enter your weight.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const validateMenstrual = (): boolean => {
    const nextErrors: Partial<Record<keyof OnboardingData, string>> = {}
    if (!data.firstPeriodAge.trim()) nextErrors.firstPeriodAge = 'Please enter your age at first period.'
    if (!data.lastPeriodDate.trim()) nextErrors.lastPeriodDate = 'Please select your last period start date.'
    if (!data.periodDurationDays.trim()) nextErrors.periodDurationDays = 'Please select your period duration.'
    if (!data.periodsRegular) nextErrors.periodsRegular = 'Please select cycle regularity.'
    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async () => {
    setIsSubmitting(true)
    try {
      await submitOnboardingData(data)
      setStep('complete')
    } finally {
      setIsSubmitting(false)
    }
  }

  switch (step) {
    case 'welcome':
      return <WelcomeStep onGetStarted={() => setStep('about')} />
    case 'about':
      return <AboutStep onBack={() => setStep('welcome')} onNext={() => setStep('basic')} />
    case 'basic':
      return (
        <BasicInfoStep
          data={data}
          errors={errors}
          onChange={handleChange}
          onBack={() => setStep('about')}
          onNext={() => {
            if (validateBasic()) setStep('menstrual')
          }}
        />
      )
    case 'menstrual':
      return (
        <MenstrualHistoryStep
          data={data}
          errors={errors}
          onChange={handleChange}
          onBack={() => setStep('basic')}
          onNext={() => {
            if (validateMenstrual()) setStep('health')
          }}
        />
      )
    case 'health':
      return (
        <HealthQuestionsStep
          data={data}
          onChange={handleChange}
          onBack={() => setStep('menstrual')}
          onNext={() => setStep('review')}
        />
      )
    case 'review':
      return (
        <ReviewStep
          data={data}
          isSubmitting={isSubmitting}
          onEditStep={target => setStep(target)}
          onBack={() => setStep('health')}
          onSubmit={handleSubmit}
        />
      )
    case 'complete':
      return <CompleteStep onGoToDashboard={() => navigate('/dashboard', { replace: true })} />
  }
}
