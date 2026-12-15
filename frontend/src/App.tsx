import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '@/providers/ThemeProvider'
import { Dashboard } from '@/pages/patient/Dashboard'
export function App() { return <ThemeProvider><BrowserRouter><Routes><Route path="*" element={<Dashboard/>}/></Routes></BrowserRouter></ThemeProvider> }
