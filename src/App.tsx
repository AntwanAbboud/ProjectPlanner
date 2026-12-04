import { useState, type ChangeEvent } from 'react'
import { format } from 'date-fns'
import type { ImportResult } from './domain/types'
import { parseTabs } from './import/parseTabs'
import { ImportSummary } from './views/ImportSummary'
import { Timeline } from './views/Timeline'
import { DetailPanel } from './views/DetailPanel'

function App() {
  const [result, setResult] = useState<ImportResult | null>(null)
  const [selectedKey, setSelectedKey] = useState<string>()
  const [today] = useState(() => format(new Date(), 'yyyy-MM-dd'))
  const selected = result?.milestones.find((m) => m.key === selectedKey)

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const texts = await Promise.all(files.map((f) => f.text()))
    setSelectedKey(undefined)
    setResult(parseTabs(files.map((f, i) => ({ name: f.name, text: texts[i] }))))
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '1rem' }}>
      <h1>Milestone Planner</h1>
      <label>
        Import CSV files <input type="file" multiple accept=".csv" onChange={onFiles} />
      </label>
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
        <p>{"Upload one or more 'Milestones ER27 - <team>.csv' exports."}</p>
      )}
    </main>
  )
}

export default App
