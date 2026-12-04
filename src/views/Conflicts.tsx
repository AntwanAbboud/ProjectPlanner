import type { Conflict } from '../domain/conflicts'
import type { Milestone } from '../domain/types'

type Props = {
  conflicts: Conflict[]
  milestones: Milestone[]
  onShow: (c: Conflict) => void
}

export function Conflicts({ conflicts, milestones, onShow }: Props) {
  if (conflicts.length === 0) return <p>No conflicts found.</p>
  const byKey = new Map(milestones.map((m) => [m.key, m]))
  return (
    <ul style={{ listStyle: 'none', padding: 0 }}>
      {conflicts.map((c) => (
        <li key={c.id}>
          <strong>{c.severity}</strong> <span>{c.message}</span>{' '}
          <span>{c.keys.flatMap((k) => byKey.get(k)?.title ?? []).join(' · ')}</span>{' '}
          <button onClick={() => onShow(c)}>Show on timeline</button>
        </li>
      ))}
    </ul>
  )
}
