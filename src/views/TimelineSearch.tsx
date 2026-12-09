import { useState } from 'react'
import { matchesQuery } from '../domain/filters'
import type { Milestone } from '../domain/types'
import { formatDate } from '../domain/timeline'

const MAX = 8
type Props = { milestones: Milestone[]; onPick: (m: Milestone) => void }

/** Find a milestone among those currently shown and jump to it. Does not hide the others. */
export function TimelineSearch({ milestones, onPick }: Props) {
  const [q, setQ] = useState('')
  const matches = q.trim() ? milestones.filter((m) => matchesQuery(m, q)) : []
  const pick = (m: Milestone) => {
    onPick(m)
    setQ('')
  }
  return (
    <div className="tl-search">
      <input
        type="search"
        aria-label="Find milestone"
        placeholder="Find milestone…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && matches[0]) pick(matches[0])
          else if (e.key === 'Escape') setQ('')
        }}
      />
      {q.trim() && (
        <ul className="tl-search-results" aria-label="Matching milestones">
          {matches.slice(0, MAX).map((m) => (
            <li key={m.key}>
              <button type="button" onClick={() => pick(m)}>
                <span className="row-team">{m.team}</span>
                <span>{m.title}</span>
                <span className="muted">{[m.goal, m.deadline].filter(Boolean).map((d) => formatDate(d!)).join(' → ')}</span>
              </button>
            </li>
          ))}
          {matches.length === 0 && <li className="muted">No match among the filtered milestones</li>}
          {matches.length > MAX && <li className="muted">{`+${matches.length - MAX} more, refine the search`}</li>}
        </ul>
      )}
    </div>
  )
}
