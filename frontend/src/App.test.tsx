import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from '@/App'
describe('patient overview', () => {
  it('renders the fictional dashboard and primary action', () => {
    render(<App />)
    expect(screen.getByText(/Anaya/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Start check-in/ })).toBeInTheDocument()
    expect(screen.getByText(/For monitoring only/)).toBeInTheDocument()
  })
})
