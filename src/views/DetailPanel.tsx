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
    <aside className="detail">
      <h2>{m.title}</h2>
      <dl>
        {fields.map(([label, value]) => (
          <div key={label} style={{ display: 'contents' }}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button type="button" onClick={onClose}>Close</button>
    </aside>
  )
}
