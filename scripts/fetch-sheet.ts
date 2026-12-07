import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { addToIndex, packSnapshot, snapshotName } from '../src/import/snapshots.ts'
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

const snapDir = new URL('snapshots/', dataDir)
mkdirSync(snapDir, { recursive: true })
writeFileSync(new URL('latest.json', dataDir), JSON.stringify(data, null, 2) + '\n')
// History is kept gzipped (one file per day) with an index.json the app can read.
const name = snapshotName(data.fetchedAt)
writeFileSync(new URL(name, snapDir), packSnapshot(data))
let index: string[] = []
try {
  index = JSON.parse(readFileSync(new URL('index.json', snapDir), 'utf8'))
} catch {
  // first snapshot
}
writeFileSync(new URL('index.json', snapDir), JSON.stringify(addToIndex(index, name), null, 2) + '\n')
console.log(`Wrote ${data.milestones.length} milestones (${data.warnings.length} warnings), snapshot ${name}.`)
