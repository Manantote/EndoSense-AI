import { useEffect, useState, type ReactNode } from 'react'
import { ThemeContext, type Preference } from '@/providers/theme-context'
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreference] = useState<Preference>(() => {
    const saved = localStorage.getItem('endosense-theme')
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  })
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => document.documentElement.classList.toggle('dark', preference === 'dark' || (preference === 'system' && media.matches))
    apply(); media.addEventListener('change', apply)
    localStorage.setItem('endosense-theme', preference)
    return () => media.removeEventListener('change', apply)
  }, [preference])
  return <ThemeContext.Provider value={{ preference, setPreference }}>{children}</ThemeContext.Provider>
}
