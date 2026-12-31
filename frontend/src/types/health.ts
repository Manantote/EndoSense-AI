export type Bleeding = 'None' | 'Spotting' | 'Light' | 'Medium' | 'Heavy'
export type Fatigue = 'None' | 'Mild' | 'Moderate' | 'Severe'
export type Medication = 'Yes' | 'No' | 'Prefer not to answer'
export type Entry = {
  date: string
  bleeding: Bleeding | null
  pain: number | null
  symptoms: string[] | null
  symptomsConfirmed?: boolean | null
  fatigue: Fatigue | null
  impact: string | null
  medication: Medication | null
}
