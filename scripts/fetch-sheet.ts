import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { allFailed, fetchSheet, sameContent, type SheetData, type Sources } from '../src/import/sheetData.ts'

const dataDir = new URL('../public/data/', import.meta.url)
const sources: Sources = JSON.parse(readFileSync(new URL('../public/sources.json', import.meta.url), 'utf8'))

if (Object.keys(sources.tabs ?? {}).length === 0) {
  console.log('No tabs in public/sources.json; nothing to fetch.')
  process.exit(0)
}

const data = await fetchSheet(sources)
for (const w of data.warnings) console.warn(`[${w.tab}] row ${w.row}: ${w.message}`)

if (allFailed(sources, data)) {
  console.error('Every tab failed to fetch; keeping existing data.')
  process.exit(1)
}

let existing: SheetData | undefined
try {
  existing = JSON.parse(readFileSync(new URL('latest.json', dataDir), 'utf8'))
} catch {
  // no previous data
}
if (existing && sameContent(existing, data)) {
  console.log('No changes since last fetch.')
  process.exit(0)
}

mkdirSync(new URL('snapshots/', dataDir), { recursive: true })
const json = JSON.stringify(data, null, 2) + '\n'
writeFileSync(new URL('latest.json', dataDir), json)
writeFileSync(new URL(`snapshots/${data.fetchedAt.slice(0, 10)}.json`, dataDir), json)
console.log(`Wrote ${data.milestones.length} milestones (${data.warnings.length} warnings).`)
