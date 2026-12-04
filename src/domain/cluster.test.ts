import { describe, it, expect } from 'vitest'
import { clusterByX } from './cluster'

describe('clusterByX', () => {
  it('returns nothing for no items', () => {
    expect(clusterByX([], 14)).toEqual([])
  })

  it('keeps items farther apart than the gap as singletons, sorted by x', () => {
    expect(
      clusterByX(
        [
          { id: 'b', x: 100 },
          { id: 'a', x: 10 },
          { id: 'c', x: 200 },
        ],
        14,
      ),
    ).toEqual([
      { ids: ['a'], x: 10 },
      { ids: ['b'], x: 100 },
      { ids: ['c'], x: 200 },
    ])
  })

  it('chains consecutive close items into one cluster at the mean x', () => {
    // 0-10, 10-20 are < 14 apart; 20-40 is not.
    const out = clusterByX(
      [
        { id: 'a', x: 0 },
        { id: 'b', x: 10 },
        { id: 'c', x: 20 },
        { id: 'd', x: 40 },
      ],
      14,
    )
    expect(out).toEqual([
      { ids: ['a', 'b', 'c'], x: 10 },
      { ids: ['d'], x: 40 },
    ])
  })

  it('handles unsorted input', () => {
    const out = clusterByX(
      [
        { id: 'c', x: 12 },
        { id: 'a', x: 0 },
        { id: 'b', x: 6 },
      ],
      14,
    )
    expect(out).toHaveLength(1)
    expect([...out[0].ids].sort()).toEqual(['a', 'b', 'c'])
    expect(out[0].x).toBe(6)
  })

  it('does not merge items exactly minGap apart', () => {
    expect(clusterByX([{ id: 'a', x: 0 }, { id: 'b', x: 14 }], 14)).toEqual([
      { ids: ['a'], x: 0 },
      { ids: ['b'], x: 14 },
    ])
    expect(clusterByX([{ id: 'a', x: 0 }, { id: 'b', x: 13.9 }], 14)).toHaveLength(1)
  })
})
