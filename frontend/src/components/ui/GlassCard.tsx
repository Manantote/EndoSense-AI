import type { ReactNode } from 'react'

export function GlassCard({ children, className = '', id }: { children: ReactNode; className?: string; id?: string }) {
  return <section id={id} className={`glass card ${className}`}>{children}</section>
}
