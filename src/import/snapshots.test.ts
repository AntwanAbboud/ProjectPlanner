import { describe, it, expect } from 'vitest'
import { addToIndex, packSnapshot, snapshotName, unpackSnapshot } from './snapshots'
import type { SheetData } from './sheetData'

const data: SheetData = { fetchedAt: '2026-12-06T19:00:12.000Z', milestones: [], warnings: [] }

describe('snapshots', () => {
  it('names the file by date', () => {
    expect(snapshotName(data.fetchedAt)).toBe('2026-12-06.json.gz')
  })
  it('round-trips through gzip and is smaller than the JSON for real-sized data', () => {
    const big: SheetData = {
      ...data,
      milestones: Array.from({ length: 200 }, (_, i) => ({
        key: `Aero:m${i}`, team: 'Aero', title: `Milestone ${i}`, goal: '2026-10-01', deadline: '2026-10-15',
        responsible: ['Daniel'], done: false, dependsOn: [], source: { tab: 'Aero', row: i + 3 },
      })),
    }
    const packed = packSnapshot(big)
    expect(unpackSnapshot(packed)).toEqual(big)
    expect(packed.length).toBeLessThan(JSON.stringify(big).length / 4)
  })
  it('keeps the index sorted and free of duplicates', () => {
    expect(addToIndex(['2026-12-06.json.gz'], '2026-11-29.json.gz')).toEqual(['2026-11-29.json.gz', '2026-12-06.json.gz'])
    expect(addToIndex(['2026-12-06.json.gz'], '2026-12-06.json.gz')).toEqual(['2026-12-06.json.gz'])
  })
})
