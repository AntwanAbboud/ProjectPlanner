import type { ChangeEvent } from 'react'
import type { Filters, Range } from '../domain/filters'
import type { Relevance } from '../domain/types'
import type { Status } from '../domain/timeline'

type Props = { filters: Filters; teams: string[]; people: string[]; onChange: (f: Filters) => void }

const STATUSES: Status[] = ['open', 'behind', 'overdue', 'done']
const RELEVANCES: Relevance[] = ['Team', 'Cross-team', 'Car-critical']
const RANGES: [string, string][] = [['', 'Any time'], ['week', 'This week'], ['2w', 'Next 2 weeks'], ['month', 'This month'], ['season', 'Season']]
const NONE: Filters = { teams: [], relevance: [], status: [], person: '', q: '' }

const selected = (e: ChangeEvent<HTMLSelectElement>) => Array.from(e.target.selectedOptions, (o) => o.value)

function Multi<T extends string>({ label, value, options, onPick }: { label: string; value: T[]; options: T[]; onPick: (v: T[]) => void }) {
  return (
    <label>
      {label}{' '}
      <select multiple value={value} onChange={(e) => onPick(selected(e) as T[])}>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  )
}

export function FilterBar({ filters, teams, people, onChange }: Props) {
  const set = (p: Partial<Filters>) => onChange({ ...filters, ...p })
  return (
    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', margin: '0.5rem 0' }}>
      <Multi label="Team" value={filters.teams} options={teams} onPick={(teams) => set({ teams })} />
      <label>
        Range{' '}
        <select value={filters.range ?? ''} onChange={(e) => set({ range: (e.target.value || undefined) as Range | undefined })}>
          {RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <Multi label="Status" value={filters.status} options={STATUSES} onPick={(status) => set({ status })} />
      <Multi label="Relevance" value={filters.relevance} options={RELEVANCES} onPick={(relevance) => set({ relevance })} />
      <label>
        Person{' '}
        <select value={filters.person} onChange={(e) => set({ person: e.target.value })}>
          <option value="">Everyone</option>
          {people.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label>
        Search <input value={filters.q} onChange={(e) => set({ q: e.target.value })} />
      </label>
      <button onClick={() => onChange(NONE)}>Clear</button>
    </div>
  )
}
