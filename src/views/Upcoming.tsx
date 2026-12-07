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
  if (groups.length === 0) return <p className="empty">Nothing upcoming in the next {weeks} weeks.</p>
  return (
    <div>
      {groups.map((g) => (
        <section key={g.weekStart}>
          <h3>{`Week of ${g.weekStart}`}</h3>
          <ul className="list">
            {g.milestones.map((m) => (
              <li key={m.key}>
                <button className="row-btn" aria-pressed={m.key === selectedKey} onClick={() => onSelect(m)} aria-label={`${m.deadline ?? m.goal} · ${m.team} · ${m.title}`}>
                  <span className="row-date">{m.deadline ?? m.goal}</span>
                  <span className="row-team">{m.team}</span>
                  <span>{m.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
