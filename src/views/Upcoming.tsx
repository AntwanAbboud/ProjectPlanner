import { upcomingByWeek } from '../domain/upcoming'
import type { Milestone } from '../domain/types'

type Props = {
  milestones: Milestone[]
  today: string
  weeks: number
  selectedKey?: string
  onSelect: (m: Milestone) => void
}

export function Upcoming({ milestones, today, weeks, selectedKey, onSelect }: Props) {
  const groups = upcomingByWeek(milestones, today, weeks)
  if (groups.length === 0) return <p>Nothing upcoming in the next {weeks} weeks.</p>
  return (
    <div>
      {groups.map((g) => (
        <section key={g.weekStart}>
          <h3>{`Week of ${g.weekStart}`}</h3>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {g.milestones.map((m) => (
              <li key={m.key}>
                <button aria-pressed={m.key === selectedKey} onClick={() => onSelect(m)}>
                  {`${m.deadline ?? m.goal} · ${m.team} · ${m.title}`}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
