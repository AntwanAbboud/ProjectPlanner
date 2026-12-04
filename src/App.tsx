import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { format } from 'date-fns'
import type { ImportResult, Milestone } from './domain/types'
import { parseTabs } from './import/parseTabs'
import { fetchSheet, allFailed, type SheetData, type Sources } from './import/sheetData'
import { ImportSummary } from './views/ImportSummary'
import { Timeline } from './views/Timeline'
import { DetailPanel } from './views/DetailPanel'
import { FilterBar } from './views/FilterBar'
import { Upcoming } from './views/Upcoming'
import { Conflicts } from './views/Conflicts'
import { detectConflicts, type Conflict } from './domain/conflicts'
import { applyFilters, parseHash, peopleOf, teamsOf, toHash, type Filters, type View } from './domain/filters'

const BASE = import.meta.env.BASE_URL
const ACTIONS_URL = 'https://github.com/AntwanAbboud/ProjectPlanner/actions/workflows/sync.yml'

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${BASE}${path}`, { cache: 'no-store' })
    return res.ok ? ((await res.json()) as T) : null
  } catch {
    return null
  }
}

function App() {
  const [result, setResult] = useState<(ImportResult & { fetchedAt?: string }) | null>(null)
  const [sources, setSources] = useState<Sources>()
  const [refreshError, setRefreshError] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const replaced = useRef(false)
  const [selectedKey, setSelectedKey] = useState<string>()
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const [nav, setNav] = useState(() => parseHash(window.location.hash))
  const { view, filters } = nav
  const visible = result ? applyFilters(result.milestones, filters, today) : []
  const visibleKeys = new Set(visible.map((m) => m.key))
  const conflicts = result ? detectConflicts(result.milestones, today).filter((c) => c.keys.some((k) => visibleKeys.has(k))) : []
  const selected = result?.milestones.find((m) => m.key === selectedKey)

  useEffect(() => {
    const onHash = () => setNav(parseHash(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  function go(v: View, f: Filters) {
    setNav({ view: v, filters: f })
    window.location.hash = toHash(v, f)
  }

  useEffect(() => {
    void getJson<SheetData>('data/latest.json').then((data) => {
      // A late response must not overwrite something the user already imported or refreshed.
      if (data && !replaced.current) setResult(data)
      setLoaded(true)
    })
    void getJson<Sources>('sources.json').then((s) => setSources(s?.tabs ? s : undefined))
  }, [])

  async function onRefresh() {
    if (!sources) return
    setRefreshError(false)
    const data = await fetchSheet(sources)
    if (allFailed(sources, data)) return setRefreshError(true)
    replaced.current = true
    setSelectedKey(undefined)
    setResult(data)
  }

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const texts = await Promise.all(files.map((f) => f.text()))
    replaced.current = true
    setSelectedKey(undefined)
    setResult(parseTabs(files.map((f, i) => ({ name: f.name, text: texts[i] }))))
  }

  function showConflict(c: Conflict) {
    setSelectedKey(c.keys[0])
    go('timeline', filters)
  }

  const toggle = (m: Milestone) => setSelectedKey((k) => (k === m.key ? undefined : m.key))

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '1rem' }}>
      <h1>Milestone Planner</h1>
      <label>
        Import CSV files <input type="file" multiple accept=".csv" onChange={onFiles} />
      </label>
      {sources && Object.keys(sources.tabs).length > 0 && (
        <button onClick={onRefresh}>Refresh from sheet</button>
      )}
      {refreshError && (
        <p role="alert">
          Could not refresh from the sheet. <a href={ACTIONS_URL}>Run the sync action instead</a>.
        </p>
      )}
      {result?.fetchedAt && <p>Data as of {result.fetchedAt}</p>}
      {result ? (
        <>
          <div role="tablist">
            {(['timeline', 'upcoming', 'conflicts'] as View[]).map((v) => (
              <button key={v} role="tab" aria-selected={v === view} onClick={() => go(v, filters)}>
                {v === 'timeline' ? 'Timeline' : v === 'upcoming' ? 'Upcoming' : `Conflicts (${conflicts.length})`}
              </button>
            ))}
          </div>
          <FilterBar
            filters={filters}
            teams={teamsOf(result.milestones)}
            people={peopleOf(result.milestones)}
            onChange={(f) => go(view, f)}
          />
          {view === 'timeline' ? (
            <Timeline milestones={visible} today={today} selectedKey={selectedKey} onSelect={toggle} />
          ) : view === 'conflicts' ? (
            <Conflicts conflicts={conflicts} milestones={result.milestones} onShow={showConflict} />
          ) : (
            <Upcoming milestones={visible} today={today} weeks={4} selectedKey={selectedKey} onSelect={toggle} />
          )}
          {selected && <DetailPanel milestone={selected} today={today} onClose={() => setSelectedKey(undefined)} />}
          <ImportSummary result={result} />
        </>
      ) : (
        loaded && <p>{"No data yet. Upload one or more 'Milestones ER27 - <team>.csv' exports."}</p>
      )}
    </main>
  )
}

export default App
