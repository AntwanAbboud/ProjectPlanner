import { useState, type ChangeEvent } from 'react'
import type { ImportResult } from './domain/types'
import { parseTabs } from './import/parseTabs'
import { ImportSummary } from './views/ImportSummary'

function App() {
  const [result, setResult] = useState<ImportResult | null>(null)

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    const texts = await Promise.all(files.map((f) => f.text()))
    setResult(parseTabs(files.map((f, i) => ({ name: f.name, text: texts[i] }))))
  }

  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', padding: '1rem' }}>
      <h1>Milestone Planner</h1>
      <label>
        Import CSV files <input type="file" multiple accept=".csv" onChange={onFiles} />
      </label>
      {result ? (
        <ImportSummary result={result} />
      ) : (
        <p>{"Upload one or more 'Milestones ER27 - <team>.csv' exports."}</p>
      )}
    </main>
  )
}

export default App
