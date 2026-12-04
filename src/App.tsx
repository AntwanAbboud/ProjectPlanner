import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { format } from 'date-fns'
import type { ImportResult } from './domain/types'
import { parseTabs } from './import/parseTabs'
import { fetchSheet, allFailed, type SheetData, type Sources } from './import/sheetData'
import { ImportSummary } from './views/ImportSummary'
import { Timeline } from './views/Timeline'
import { DetailPanel } from './views/DetailPanel'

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
  const selected = result?.milestones.find((m) => m.key === selectedKey)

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
          <Timeline
            milestones={result.milestones}
            today={today}
            selectedKey={selectedKey}
            onSelect={(m) => setSelectedKey((k) => (k === m.key ? undefined : m.key))}
          />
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
