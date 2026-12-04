import type { Milestone } from '../domain/types'
import { formatDate, milestoneStatus } from '../domain/timeline'

type Props = { milestone: Milestone; today: string; onClose: () => void }

export function DetailPanel({ milestone: m, today, onClose }: Props) {
  const date = (d?: string) => (d ? formatDate(d) : '–')
  const fields: [string, string][] = [
    ['Team', m.team],
    ['Goal', date(m.goal)],
    ['Deadline', date(m.deadline)],
    ['Responsible', m.responsible.join(', ') || '–'],
    ['Status', milestoneStatus(m, today)],
    ['Done date', date(m.doneDate)],
    ['Comment', m.comment || '–'],
    ['Source', `${m.source.tab} row ${m.source.row}`],
  ]
  return (
    <aside style={{ position: 'fixed', right: 16, bottom: 16, background: '#fff', boxShadow: '0 4px 16px #0003', border: '1px solid #d1d5db', borderRadius: 6, padding: '0.5rem 1rem', maxWidth: 520 }}>
      <h2>{m.title}</h2>
      <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '0.25rem 1rem' }}>
        {fields.map(([label, value]) => (
          <div key={label} style={{ display: 'contents' }}>
            <dt style={{ fontWeight: 'bold' }}>{label}</dt>
            <dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onClose}>Close</button>
    </aside>
  )
}
