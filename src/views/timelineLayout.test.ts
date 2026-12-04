import { describe, it, expect } from 'vitest'
import { packRows } from './timelineLayout'

describe('packRows', () => {
  it('puts non-overlapping intervals in the same row', () => {
    expect(packRows([{ start: 0, end: 10 }, { start: 20, end: 30 }, { start: 40, end: 50 }], 5)).toEqual([0, 0, 0])
  })

  it('opens a new row for overlapping intervals and reuses the lowest free row', () => {
    expect(
      packRows(
        [
          { start: 0, end: 30 },
          { start: 10, end: 40 },
          { start: 20, end: 50 },
          { start: 45, end: 60 }, // row 0 free again (30 + 5 <= 45)
        ],
        5,
      ),
    ).toEqual([0, 1, 2, 0])
  })

  it('respects the gap', () => {
    expect(packRows([{ start: 0, end: 10 }, { start: 15, end: 20 }], 5)).toEqual([0, 0])
    expect(packRows([{ start: 0, end: 10 }, { start: 14, end: 20 }], 5)).toEqual([0, 1])
  })

  it('returns rows in input order even when input is not sorted by start', () => {
    expect(packRows([{ start: 50, end: 60 }, { start: 0, end: 55 }, { start: 10, end: 20 }], 0)).toEqual([1, 0, 1])
  })

  it('returns [] for no intervals', () => {
    expect(packRows([], 5)).toEqual([])
  })
})
