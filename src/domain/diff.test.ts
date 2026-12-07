import { describe, it, expect } from 'vitest'
import { diffMilestones, movedCount } from './diff'
import type { Milestone } from './types'

let n = 0
const ms = (p: Partial<Milestone> = {}): Milestone => {
  const title = p.title ?? `M${++n}`
  return { key: `Aero:${title}`, team: 'Aero', title, responsible: [], done: false, dependsOn: [], source: { tab: 'Aero', row: 3 }, ...p }
}

describe('diffMilestones', () => {
  it('returns nothing for identical data', () => {
    const a = [ms({ title: 'A', goal: '2026-10-01' })]
    expect(diffMilestones(a, structuredClone(a))).toEqual([])
  })

  it('reports goal and deadline moves with signed day counts', () => {
    const prev = [ms({ title: 'A', goal: '2026-10-01', deadline: '2026-10-10' })]
    const next = [ms({ title: 'A', goal: '2026-10-08', deadline: '2026-10-07' })]
    expect(diffMilestones(prev, next)).toEqual([
      { kind: 'goal', key: 'Aero:A', team: 'Aero', title: 'A', from: '2026-10-01', to: '2026-10-08', days: 7 },
      { kind: 'deadline', key: 'Aero:A', team: 'Aero', title: 'A', from: '2026-10-10', to: '2026-10-07', days: -3 },
    ])
  })

  it('a date that appears or disappears is a move without a day count', () => {
    const [c] = diffMilestones([ms({ title: 'A' })], [ms({ title: 'A', goal: '2026-10-01' })])
    expect(c).toMatchObject({ kind: 'goal', from: undefined, to: '2026-10-01', days: undefined })
  })

  it('detects newly done (but not done reverted), added and removed', () => {
    const prev = [ms({ title: 'A' }), ms({ title: 'B', done: true }), ms({ title: 'Gone', goal: '2026-11-01' })]
    const next = [ms({ title: 'A', done: true }), ms({ title: 'B' }), ms({ title: 'New', goal: '2026-12-01' })]
    expect(diffMilestones(prev, next).map((c) => [c.kind, c.title])).toEqual([
      ['done', 'A'],
      ['added', 'New'],
      ['removed', 'Gone'],
    ])
  })

  it('sorts moves by slip size, regardless of direction, before the other kinds', () => {
    const prev = [ms({ title: 'Small', goal: '2026-10-01' }), ms({ title: 'Big', goal: '2026-10-01' }), ms({ title: 'D' })]
    const next = [ms({ title: 'Small', goal: '2026-10-03' }), ms({ title: 'Big', goal: '2026-09-01' }), ms({ title: 'D', done: true })]
    expect(diffMilestones(prev, next).map((c) => c.title)).toEqual(['Big', 'Small', 'D'])
  })

  it('matches by key, so the same title in another team is a different milestone', () => {
    const prev = [ms({ title: 'A', team: 'Aero', key: 'aero:a' })]
    const next = [ms({ title: 'A', team: 'HR', key: 'hr:a' })]
    expect(diffMilestones(prev, next).map((c) => c.kind)).toEqual(['added', 'removed'])
  })
})

describe('movedCount', () => {
  it('counts milestones, not individual date changes', () => {
    const prev = [ms({ title: 'A', goal: '2026-10-01', deadline: '2026-10-05' }), ms({ title: 'B', goal: '2026-10-01' })]
    const next = [ms({ title: 'A', goal: '2026-10-02', deadline: '2026-10-06' }), ms({ title: 'B', goal: '2026-10-01', done: true })]
    expect(movedCount(diffMilestones(prev, next))).toBe(1)
  })
})
