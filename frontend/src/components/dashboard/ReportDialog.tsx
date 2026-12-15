import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import type { Entry } from '@/types/health'
import { weeklySummary } from '@/services/healthAnalytics'
export function ReportDialog({ open, onClose, entries, cycleDay, bleedingDays }: { open: boolean; onClose: () => void; entries: Entry[]; cycleDay: number; bleedingDays: number }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; if (!dialog) return; if (open && !dialog.open) dialog.showModal(); if (!open && dialog.open) dialog.close() }, [open])
  const week = weeklySummary(entries)
  return <dialog ref={ref} className="check-dialog report-dialog" onClose={onClose} onCancel={onClose} aria-labelledby="report-title"><div className="dialog-head"><div><p className="eyebrow">Demonstration preview</p><h2 id="report-title">Your health summary</h2><p>A snapshot of fictional records in this session.</p></div><button className="icon-button" aria-label="Close report" onClick={onClose}><X size={20}/></button></div><div className="report-body"><div className="report-stat"><strong>{week.count} / 7</strong><span>days logged this week</span></div><p>Cycle day {cycleDay} since recorded start · {bleedingDays} recorded bleeding days. Next period estimate unavailable.</p><h3>Recent records</h3>{entries.slice().sort((a,b) => b.date.localeCompare(a.date)).slice(0,7).map(entry => <div className="report-row" key={entry.date}><strong>{entry.date}</strong><span>{entry.pain === null ? 'Pain not recorded' : `Pain ${entry.pain}/10`}</span><span>{entry.bleeding === null ? 'Bleeding not recorded' : entry.bleeding}</span></div>)}<p className="fine-print">This preview is for demonstration only. Missing records mean no information was entered. It is not a diagnosis or a clinical report.</p></div></dialog>
}
