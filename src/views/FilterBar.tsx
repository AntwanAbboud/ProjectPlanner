import type { Filters, Range } from '../domain/filters'
import type { Relevance } from '../domain/types'
import type { Status } from '../domain/timeline'

type Props = { filters: Filters; teams: string[]; people: string[]; onChange: (f: Filters) => void }

const STATUSES: [Status, string][] = [['open', 'Open'], ['behind', 'Past goal'], ['overdue', 'Overdue'], ['done', 'Done']]
const RELEVANCES: Relevance[] = ['Team', 'Cross-team', 'Car-critical']
const RANGES: [string, string][] = [['', 'Any time'], ['week', 'This week'], ['2w', 'Next 2 weeks'], ['month', 'This month'], ['season', 'Season']]
const NONE: Filters = { teams: [], relevance: [], status: [], person: '', q: '' }

const toggle = <T,>(list: T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function FilterBar({ filters, teams, people, onChange }: Props) {
  const set = (p: Partial<Filters>) => onChange({ ...filters, ...p })
  return (
    <div className="filters">
      <div role="group" aria-label="Team" className="filter-group">
        <span className="filter-title">
          Team
          <button type="button" className="link-btn" disabled={!filters.teams.length} onClick={() => set({ teams: [] })}>All teams</button>
        </span>
        <div className="chips">
          {teams.map((t) => (
            <button key={t} type="button" className="chip" aria-pressed={filters.teams.includes(t)} onClick={() => set({ teams: toggle(filters.teams, t) })}>
              {t}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label="Status" className="filter-group">
        <span className="filter-title" aria-hidden="true">Status</span>
        <div className="seg">
          {STATUSES.map(([v, label]) => (
            <button key={v} type="button" aria-pressed={filters.status.includes(v)} onClick={() => set({ status: toggle(filters.status, v) })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label="Relevance" className="filter-group">
        <span className="filter-title" aria-hidden="true">Relevance</span>
        <div className="chips">
          {RELEVANCES.map((r) => (
            <button key={r} type="button" className="chip" aria-pressed={filters.relevance.includes(r)} onClick={() => set({ relevance: toggle(filters.relevance, r) })}>
              {r}
            </button>
          ))}
        </div>
      </div>
      <label className="filter-group">
        <span className="filter-title">Range</span>
        <select value={filters.range ?? ''} onChange={(e) => set({ range: (e.target.value || undefined) as Range | undefined })}>
          {RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label className="filter-group">
        <span className="filter-title">Person</span>
        <select value={filters.person} onChange={(e) => set({ person: e.target.value })}>
          <option value="">Everyone</option>
          {people.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="filter-group">
        <span className="filter-title">Search</span>
        <input type="search" placeholder="Title or person" value={filters.q} onChange={(e) => set({ q: e.target.value })} />
      </label>
      <button type="button" onClick={() => onChange(NONE)}>Clear</button>
    </div>
  )
}
