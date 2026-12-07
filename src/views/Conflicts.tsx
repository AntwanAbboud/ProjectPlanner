import type { Conflict } from '../domain/conflicts'
import type { Milestone } from '../domain/types'

type Props = {
  conflicts: Conflict[]
  milestones: Milestone[]
  onShow: (c: Conflict) => void
}

export function Conflicts({ conflicts, milestones, onShow }: Props) {
  if (conflicts.length === 0) return <p className="empty">No conflicts found.</p>
  const byKey = new Map(milestones.map((m) => [m.key, m]))
  return (
    <ul className="list">
      {conflicts.map((c) => (
        <li key={c.id}>
          <span className="sev" data-sev={c.severity}>{c.severity}</span>
          <span className="conflict-text">
            <span>{c.message}</span>{' '}
            <span className="conflict-titles">{c.keys.flatMap((k) => byKey.get(k)?.title ?? []).join(' · ')}</span>
          </span>
          <button onClick={() => onShow(c)}>Show on timeline</button>
        </li>
      ))}
    </ul>
  )
}
