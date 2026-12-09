import type { ChangeEvent } from 'react'
import { formatDistance, parseISO } from 'date-fns'
import type { View } from '../domain/filters'

type Props = {
  view: View
  conflictCount: number
  fetchedAt?: string
  hasData: boolean
  now?: Date
  canRefresh: boolean
  refreshing?: boolean
  onView: (v: View) => void
  onRefresh: () => void
  onFiles: (e: ChangeEvent<HTMLInputElement>) => void
}

const STALE_AFTER = 8 * 24 * 60 * 60 * 1000 // weekly sync + a day of slack

export function TopBar({ view, conflictCount, fetchedAt, hasData, now = new Date(), canRefresh, refreshing, onView, onRefresh, onFiles }: Props) {
  const tabs: [View, string][] = [['timeline', 'Timeline'], ['all', 'All milestones'], ['upcoming', 'Upcoming'], ['conflicts', `Conflicts (${conflictCount})`], ['changes', 'Changes']]
  const fetched = fetchedAt ? parseISO(fetchedAt) : undefined
  return (
    <header className="topbar">
      <span className="brand">ER27 Milestones</span>
      <div role="tablist" className="tabs">
        {tabs.map(([v, label]) => (
          <button key={v} type="button" role="tab" aria-selected={v === view} onClick={() => onView(v)}>
            {label}
          </button>
        ))}
      </div>
      {fetched ? (
        <span className="freshness" data-stale={now.getTime() - fetched.getTime() > STALE_AFTER}>
          {`Updated ${formatDistance(fetched, now)} ago`}
        </span>
      ) : (
        hasData && <span className="freshness">Imported from files</span>
      )}
      {canRefresh && <button type="button" disabled={refreshing} onClick={onRefresh}>{refreshing ? 'Refreshing…' : 'Refresh from sheet'}</button>}
      <label className="btn">
        Import CSV files <input className="visually-hidden" type="file" multiple accept=".csv" onChange={onFiles} />
      </label>
    </header>
  )
}
