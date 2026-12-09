import type { Milestone } from '../domain/types'
import { formatDate, milestoneStatus } from '../domain/timeline'

type Props = { milestones: Milestone[]; today: string; selectedKey?: string; onSelect: (m: Milestone) => void }

const STATUS_LABEL = { done: 'Done', overdue: 'Past deadline', behind: 'Past goal', open: 'Upcoming' }
const sortDate = (m: Milestone) => m.goal ?? m.deadline ?? '9999'

/** Every milestone (already filtered by the caller) as a table, earliest first. */
export function MilestoneList({ milestones, today, selectedKey, onSelect }: Props) {
  if (milestones.length === 0) return <p className="empty">No milestones match the filters.</p>
  const rows = [...milestones].sort((a, b) => sortDate(a).localeCompare(sortDate(b)) || a.title.localeCompare(b.title))
  return (
    <div>
      <p className="muted">{`${rows.length} milestones`}</p>
      <table className="all-table">
        <thead>
          <tr>
            <th>Team</th><th>Milestone</th><th>Goal</th><th>Deadline</th><th>Responsible</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const status = milestoneStatus(m, today)
            return (
              <tr key={m.key} data-status={status} aria-selected={m.key === selectedKey}>
                <td>{m.team}</td>
                <td>
                  <button type="button" className="row-btn" aria-pressed={m.key === selectedKey} onClick={() => onSelect(m)}>
                    {m.title}
                  </button>
                </td>
                <td>{m.goal ? formatDate(m.goal) : ''}</td>
                <td>{m.deadline ? formatDate(m.deadline) : ''}</td>
                <td>{m.responsible.join(', ')}</td>
                <td>{STATUS_LABEL[status]}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
