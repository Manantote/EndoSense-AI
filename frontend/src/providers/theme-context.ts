import { createContext, useContext } from 'react'
export type Preference = 'light' | 'dark' | 'system'
export const ThemeContext = createContext<{ preference: Preference; setPreference: (value: Preference) => void }>({ preference: 'system', setPreference: () => {} })
export const useTheme = () => useContext(ThemeContext)
