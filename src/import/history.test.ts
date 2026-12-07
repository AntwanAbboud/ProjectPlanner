import { describe, it, expect } from 'vitest'
import { loadBaseline } from './history'
import { packSnapshot } from './snapshots'
import type { SheetData } from './sheetData'

const snap = (fetchedAt: string, title: string): SheetData => ({
  fetchedAt,
  warnings: [],
  milestones: [{ key: title, team: 'Aero', title, responsible: [], done: false, dependsOn: [], source: { tab: 'Aero', row: 3 } }],
})
const FILES: Record<string, SheetData> = {
  '2026-11-22.json.gz': snap('2026-11-22T19:00:00Z', 'old'),
  '2026-11-29.json.gz': snap('2026-11-29T19:00:00Z', 'prev'),
  '2026-12-06.json.gz': snap('2026-12-06T19:00:00Z', 'current'),
}
const fake = (index: unknown = Object.keys(FILES)): typeof fetch =>
  (async (url: string) => {
    if (url.endsWith('index.json')) return new Response(JSON.stringify(index))
    const f = FILES[url.split('/').pop()!]
    return f ? new Response(new Uint8Array(packSnapshot(f))) : new Response('', { status: 404 })
  }) as unknown as typeof fetch

describe('loadBaseline', () => {
  it('returns the newest snapshot from an earlier day than the current data', async () => {
    const b = await loadBaseline('/', '2026-12-06T19:00:00Z', fake())
    expect(b?.milestones[0].title).toBe('prev')
  })
  it('is null when only the current day (or nothing) exists', async () => {
    expect(await loadBaseline('/', '2026-11-22T19:00:00Z', fake())).toBeNull()
    expect(await loadBaseline('/', '2026-12-06T19:00:00Z', fake([]))).toBeNull()
  })
  it('is null when the index or file is missing or broken', async () => {
    expect(await loadBaseline('/', '2026-12-06T19:00:00Z', (async () => new Response('', { status: 404 })) as unknown as typeof fetch)).toBeNull()
    expect(await loadBaseline('/', '2026-12-06T19:00:00Z', fake(['2026-11-30.json.gz']))).toBeNull()
  })
})
