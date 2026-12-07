import { writeFileSync } from 'node:fs'
import { sourcesFromPubHtml } from '../src/import/pubhtml.ts'

const url = process.argv[2]
if (!url) {
  console.error('Usage: npm run sources -- <"Publish to web" .../pubhtml URL>')
  process.exit(1)
}
const res = await fetch(url)
if (!res.ok) {
  console.error(`Could not fetch ${url}: HTTP ${res.status}`)
  process.exit(1)
}
const sources = sourcesFromPubHtml(await res.text(), url)
const names = Object.keys(sources.tabs)
if (names.length === 0) {
  console.error('No tabs found. Is the whole document published (File > Share > Publish to web > Entire document)?')
  process.exit(1)
}
writeFileSync(new URL('../public/sources.json', import.meta.url), JSON.stringify(sources, null, 2) + '\n')
console.log(`Wrote ${names.length} tabs to public/sources.json: ${names.join(', ')}`)
