import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { format } from 'date-fns'
import type { ImportResult, Milestone } from './domain/types'
import { parseTabs } from './import/parseTabs'
import { fetchSheet, allFailed, type SheetData, type Sources } from './import/sheetData'
import { ImportSummary } from './views/ImportSummary'
import { Timeline } from './views/Timeline'
import { DetailPanel } from './views/DetailPanel'
import { FilterBar } from './views/FilterBar'
import { Upcoming } from './views/Upcoming'
import { MilestoneList } from './views/MilestoneList'
import { Conflicts } from './views/Conflicts'
import { detectConflicts, type Conflict } from './domain/conflicts'
import { applyFilters, peopleOf, teamsOf } from './domain/filters'
import { summarize } from './domain/summary'
import { diffMilestones, movedCount } from './domain/diff'
import { loadBaseline } from './import/history'
import { Changes } from './views/Changes'
import { NavProvider, useNav } from './state/nav'
import { SummaryStrip } from './views/SummaryStrip'
import { TopBar } from './views/TopBar'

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

function Shell() {
  const [result, setResult] = useState<(ImportResult & { fetchedAt?: string }) | null>(null)
  const [sources, setSources] = useState<Sources>()
  const [refreshError, setRefreshError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const replaced = useRef(false)
  const [baseline, setBaseline] = useState<SheetData | null>(null)
  const [selectedKey, setSelectedKey] = useState<string>()
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const { view, filters, go } = useNav()
  // Memoised: these are O(n) to O(n^2) and must not rerun on unrelated renders (selection, refresh state).
  const visible = useMemo(() => (result ? applyFilters(result.milestones, filters, today) : []), [result, filters, today])
  const allConflicts = useMemo(() => (result ? detectConflicts(result.milestones, today) : []), [result, today])
  const conflicts = useMemo(() => {
    const keys = new Set(visible.map((m) => m.key))
    return allConflicts.filter((c) => c.keys.some((k) => keys.has(k)))
  }, [allConflicts, visible])
  const changes = useMemo(() => (baseline && result ? diffMilestones(baseline.milestones, result.milestones) : null), [baseline, result])
  const conflictKeys = useMemo(() => new Set(conflicts.flatMap((c) => c.keys)), [conflicts])
  const selected = result?.milestones.find((m) => m.key === selectedKey)

  useEffect(() => {
    void getJson<SheetData>('data/latest.json').then((data) => {
      // A late response must not overwrite something the user already imported or refreshed.
      if (data && !replaced.current) setResult(data)
      if (data) void loadBaseline(BASE, data.fetchedAt).then(setBaseline)
      setLoaded(true)
    })
    void getJson<Sources>('sources.json').then((s) => setSources(s?.tabs ? s : undefined))
  }, [])

  async function onRefresh() {
    if (!sources || refreshing) return
    setRefreshing(true)
    setRefreshError(false)
    try {
      const data = await fetchSheet(sources)
      if (allFailed(sources, data)) return setRefreshError(true)
      replaced.current = true
      setSelectedKey(undefined)
      setResult(data)
    } finally {
      setRefreshing(false)
    }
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

  function onPick(tile: 'due' | 'moved' | 'pastGoal' | 'overdue' | 'conflicts') {
    if (tile === 'due') go('upcoming', { ...filters, range: 'week' })
    else if (tile === 'moved') go('changes', filters)
    else if (tile === 'pastGoal') go('timeline', { ...filters, status: ['behind'] })
    else if (tile === 'overdue') go('timeline', { ...filters, status: ['overdue'] })
    else go('conflicts', filters)
  }

  async function loadSample() {
    if (!import.meta.env.DEV) return
    const { loadSampleData } = await import('./sampleData')
    replaced.current = true
    setResult(loadSampleData())
  }

  const toggle = (m: Milestone) => setSelectedKey((k) => (k === m.key ? undefined : m.key))

  return (
    <main className="app">
      <h1 className="visually-hidden">Milestone Planner</h1>
      <div className="band">
      <TopBar
        view={view}
        conflictCount={conflicts.length}
        fetchedAt={result?.fetchedAt}
        hasData={!!result}
        canRefresh={!!sources && Object.keys(sources.tabs).length > 0}
        onView={(v) => go(v, filters)}
        refreshing={refreshing}
        onRefresh={onRefresh}
        onFiles={onFiles}
      />
      {result?.fetchedAt && <p className="muted">Data as of {result.fetchedAt}</p>}
      {result && <SummaryStrip summary={summarize(visible, conflicts.length, today, changes ? movedCount(changes) : null)} onPick={onPick} />}
      </div>
      {refreshError && (
        <p role="alert">
          Could not refresh from the sheet. <a href={ACTIONS_URL}>Run the sync action instead</a>.
        </p>
      )}
      {result ? (
        <>
          <div className="shell">
            <div className="rail">
              <FilterBar
                filters={filters}
                teams={teamsOf(result.milestones)}
                people={peopleOf(result.milestones)}
                onChange={(f) => go(view, f, { replace: f.q !== filters.q })}
              />
            </div>
            <section className="main">
              {view === 'timeline' ? (
                <Timeline milestones={visible} today={today} selectedKey={selectedKey} conflictKeys={conflictKeys} showDone={filters.status.includes('done')} onSelect={toggle} />
              ) : view === 'all' ? (
                <MilestoneList milestones={visible} today={today} selectedKey={selectedKey} onSelect={toggle} />
              ) : view === 'changes' ? (
                <Changes
                  changes={changes}
                  since={baseline?.fetchedAt.slice(0, 10)}
                  onShow={(key) => {
                    setSelectedKey(key)
                    go('timeline', filters)
                  }}
                />
              ) : view === 'conflicts' ? (
                <Conflicts conflicts={conflicts} milestones={result.milestones} onShow={showConflict} />
              ) : (
                <Upcoming milestones={visible} today={today} weeks={4} selectedKey={selectedKey} onSelect={toggle} />
              )}
            </section>
          </div>
          {selected && <DetailPanel milestone={selected} today={today} onClose={() => setSelectedKey(undefined)} />}
          <ImportSummary result={result} />
        </>
      ) : (
        loaded && (
          <div>
            <p>{"No data yet. Upload one or more 'Milestones ER27 - <team>.csv' exports."}</p>
            {import.meta.env.DEV && <button onClick={loadSample}>Try with sample data</button>}
          </div>
        )
      )}
    </main>
  )
}

function App() {
  return (
    <NavProvider>
      <Shell />
    </NavProvider>
  )
}

export default App
