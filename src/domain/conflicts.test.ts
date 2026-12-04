import { describe, it, expect } from 'vitest'
import { detectConflicts, type Conflict, type ConflictKind } from './conflicts'
import type { Milestone } from './types'

const TODAY = '2026-12-04' // Friday; current week starts Monday 2026-11-30

let n = 0
function ms(p: Partial<Milestone> = {}): Milestone {
  const title = p.title ?? `M${++n}`
  const team = p.team ?? 'Aero'
  return {
    key: `${team}:${title}`,
    team,
    title,
    responsible: [],
    done: false,
    dependsOn: [],
    source: { tab: team, row: 3 },
    ...p,
  }
}
const kind = (cs: Conflict[], k: ConflictKind) => cs.filter((c) => c.kind === k)

describe('detectConflicts', () => {
  it('returns [] for no milestones', () => {
    expect(detectConflicts([], TODAY)).toEqual([])
  })

  it('returns [] for healthy milestones', () => {
    expect(detectConflicts([ms({ goal: '2026-12-08', deadline: '2026-12-10' }), ms({ deadline: '2026-12-20' })], TODAY)).toEqual([])
  })

  describe('goal-after-deadline', () => {
    it('flags goal later than deadline as medium, with the milestone key', () => {
      const a = ms({ goal: '2026-12-20', deadline: '2026-12-10' })
      const cs = kind(detectConflicts([a], TODAY), 'goal-after-deadline')
      expect(cs).toHaveLength(1)
      expect(cs[0].severity).toBe('medium')
      expect(cs[0].keys).toEqual([a.key])
      expect(cs[0].message.length).toBeGreaterThan(0)
    })

    it('does not flag equal dates, goal before deadline, or a missing date', () => {
      const out = detectConflicts(
        [
          ms({ goal: '2026-12-10', deadline: '2026-12-10' }),
          ms({ goal: '2026-12-08', deadline: '2026-12-10' }),
          ms({ goal: '2026-12-20' }),
          ms({ deadline: '2026-12-10' }),
        ],
        TODAY,
      )
      expect(kind(out, 'goal-after-deadline')).toEqual([])
    })

    it('skips done milestones', () => {
      expect(detectConflicts([ms({ done: true, goal: '2026-12-20', deadline: '2026-12-10' })], TODAY)).toEqual([])
    })
  })

  describe('overdue', () => {
    it('flags an open milestone past its deadline, with date = deadline', () => {
      const a = ms({ deadline: '2026-12-03' })
      const cs = kind(detectConflicts([a], TODAY), 'overdue')
      expect(cs).toHaveLength(1)
      expect(cs[0].keys).toEqual([a.key])
      expect(cs[0].date).toBe('2026-12-03')
    })

    it('is medium for Team or unset relevance, high for Cross-team and Car-critical', () => {
      const sev = (relevance?: Milestone['relevance']) =>
        kind(detectConflicts([ms({ deadline: '2026-11-20', relevance })], TODAY), 'overdue')[0].severity
      expect(sev(undefined)).toBe('medium')
      expect(sev('Team')).toBe('medium')
      expect(sev('Cross-team')).toBe('high')
      expect(sev('Car-critical')).toBe('high')
    })

    it('does not flag deadline == today, a future deadline, done, or no deadline', () => {
      const out = detectConflicts(
        [
          ms({ deadline: TODAY }),
          ms({ deadline: '2026-12-05' }),
          ms({ done: true, deadline: '2026-11-01' }),
          ms({ goal: '2026-11-01' }),
        ],
        TODAY,
      )
      expect(kind(out, 'overdue')).toEqual([])
    })
  })

  describe('dependency-order', () => {
    it('flags A due before its prerequisite B (deadline), high, keys = [A, B]', () => {
      const b = ms({ title: 'B', team: 'Chassis', deadline: '2026-12-20' })
      const a = ms({ title: 'A', deadline: '2026-12-10', dependsOn: [b.key] })
      const cs = kind(detectConflicts([a, b], TODAY), 'dependency-order')
      expect(cs).toHaveLength(1)
      expect(cs[0].severity).toBe('high')
      expect(cs[0].keys).toEqual([a.key, b.key])
    })

    it('flags on goal order alone', () => {
      const b = ms({ title: 'B', goal: '2026-12-20' })
      const a = ms({ title: 'A', goal: '2026-12-10', dependsOn: [b.key] })
      expect(kind(detectConflicts([a, b], TODAY), 'dependency-order')).toHaveLength(1)
    })

    it('flags when only one of goal/deadline is out of order', () => {
      const b = ms({ title: 'B', goal: '2026-12-10', deadline: '2026-12-20' })
      const a = ms({ title: 'A', goal: '2026-12-12', deadline: '2026-12-15', dependsOn: [b.key] })
      expect(kind(detectConflicts([a, b], TODAY), 'dependency-order')).toHaveLength(1)
    })

    it('does not flag equal dates or A after B', () => {
      const b = ms({ title: 'B', goal: '2026-12-10', deadline: '2026-12-12' })
      const equal = ms({ title: 'A1', goal: '2026-12-10', deadline: '2026-12-12', dependsOn: [b.key] })
      const later = ms({ title: 'A2', goal: '2026-12-15', deadline: '2026-12-18', dependsOn: [b.key] })
      expect(kind(detectConflicts([equal, later, b], TODAY), 'dependency-order')).toEqual([])
    })

    it('compares a field only when both sides have it', () => {
      const b = ms({ title: 'B', deadline: '2026-12-20' })
      const a = ms({ title: 'A', goal: '2026-12-01', dependsOn: [b.key] }) // goal has no counterpart on B
      expect(kind(detectConflicts([a, b], TODAY), 'dependency-order')).toEqual([])
    })

    it('ignores unknown dependency keys without throwing', () => {
      const a = ms({ deadline: '2026-12-10', dependsOn: ['nope:missing'] })
      expect(kind(detectConflicts([a], TODAY), 'dependency-order')).toEqual([])
    })

    it('does not flag when the prerequisite B is done', () => {
      const b = ms({ title: 'B', done: true, deadline: '2026-12-20' })
      const a = ms({ title: 'A', deadline: '2026-12-10', dependsOn: [b.key] })
      expect(kind(detectConflicts([a, b], TODAY), 'dependency-order')).toEqual([])
    })

    it('does not flag when the dependent A is done', () => {
      const b = ms({ title: 'B', deadline: '2026-12-20' })
      const a = ms({ title: 'A', done: true, deadline: '2026-12-10', dependsOn: [b.key] })
      expect(kind(detectConflicts([a, b], TODAY), 'dependency-order')).toEqual([])
    })
  })

  describe('crowded-week', () => {
    const crowd = (count: number, deadline = '2026-12-09', relevance: Milestone['relevance'] = 'Cross-team') =>
      Array.from({ length: count }, (_, i) => ms({ title: `X${deadline}-${i}`, deadline, relevance }))

    it('does not flag exactly 3 (default N) but flags 4, one conflict with all keys, medium, date = week start', () => {
      expect(kind(detectConflicts(crowd(3), TODAY), 'crowded-week')).toEqual([])
      const four = crowd(4)
      const cs = kind(detectConflicts(four, TODAY), 'crowded-week')
      expect(cs).toHaveLength(1)
      expect(cs[0].severity).toBe('medium')
      expect(cs[0].date).toBe('2026-12-07')
      expect([...cs[0].keys].sort()).toEqual(four.map((m) => m.key).sort())
    })

    it('counts Cross-team and Car-critical together, and ignores Team/unset relevance', () => {
      const mixed = [
        ms({ deadline: '2026-12-08', relevance: 'Cross-team' }),
        ms({ deadline: '2026-12-09', relevance: 'Cross-team' }),
        ms({ deadline: '2026-12-10', relevance: 'Car-critical' }),
        ms({ deadline: '2026-12-11', relevance: 'Car-critical' }),
      ]
      expect(kind(detectConflicts(mixed, TODAY), 'crowded-week')).toHaveLength(1)
      const withTeam = [...mixed.slice(0, 3), ms({ deadline: '2026-12-11', relevance: 'Team' }), ms({ deadline: '2026-12-11' })]
      expect(kind(detectConflicts(withTeam, TODAY), 'crowded-week')).toEqual([])
    })

    it('uses Monday-start weeks (Sunday belongs to the previous week) and falls back to goal', () => {
      const split = [
        ...crowd(2, '2026-12-13'), // Sunday, week of 12-07
        ...crowd(2, '2026-12-14'), // Monday, week of 12-14
      ]
      expect(kind(detectConflicts(split, TODAY), 'crowded-week')).toEqual([])
      const goalOnly = Array.from({ length: 4 }, (_, i) => ms({ title: `G${i}`, goal: '2026-12-16', relevance: 'Car-critical' }))
      const cs = kind(detectConflicts(goalOnly, TODAY), 'crowded-week')
      expect(cs).toHaveLength(1)
      expect(cs[0].date).toBe('2026-12-14')
    })

    it('excludes done milestones', () => {
      const items = [...crowd(3), ms({ title: 'done', done: true, deadline: '2026-12-09', relevance: 'Cross-team' })]
      expect(kind(detectConflicts(items, TODAY), 'crowded-week')).toEqual([])
    })

    it('excludes weeks before the week of today but includes the current week', () => {
      expect(kind(detectConflicts(crowd(4, '2026-11-25'), TODAY), 'crowded-week')).toEqual([])
      const cs = kind(detectConflicts(crowd(4, '2026-12-05'), TODAY), 'crowded-week')
      expect(cs).toHaveLength(1)
      expect(cs[0].date).toBe('2026-11-30')
    })

    it('emits one conflict per crowded week', () => {
      const cs = kind(detectConflicts([...crowd(4, '2026-12-09'), ...crowd(4, '2026-12-16')], TODAY), 'crowded-week')
      expect(cs.map((c) => c.date).sort()).toEqual(['2026-12-07', '2026-12-14'])
    })

    it('honours maxCrossTeamPerWeek', () => {
      expect(kind(detectConflicts(crowd(3), TODAY, { maxCrossTeamPerWeek: 2 }), 'crowded-week')).toHaveLength(1)
      expect(kind(detectConflicts(crowd(4), TODAY, { maxCrossTeamPerWeek: 4 }), 'crowded-week')).toEqual([])
    })
  })

  describe('overloaded-person', () => {
    const load = (person: string, count: number, deadline = '2026-12-09') =>
      Array.from({ length: count }, (_, i) => ms({ title: `${person}-${deadline}-${i}`, deadline, responsible: [person] }))

    it('does not flag exactly 3 (default M) but flags 4: low, date = week start, all keys', () => {
      expect(kind(detectConflicts(load('Daniel', 3), TODAY), 'overloaded-person')).toEqual([])
      const four = load('Daniel', 4)
      const cs = kind(detectConflicts(four, TODAY), 'overloaded-person')
      expect(cs).toHaveLength(1)
      expect(cs[0].severity).toBe('low')
      expect(cs[0].date).toBe('2026-12-07')
      expect([...cs[0].keys].sort()).toEqual(four.map((m) => m.key).sort())
      expect(cs[0].message).toMatch(/Daniel/)
    })

    it('counts per person, including multi-person responsible lists', () => {
      const shared = Array.from({ length: 4 }, (_, i) => ms({ title: `S${i}`, deadline: '2026-12-09', responsible: ['Daniel', 'Sixten'] }))
      const cs = kind(detectConflicts(shared, TODAY), 'overloaded-person')
      expect(cs).toHaveLength(2)
      expect(cs.map((c) => c.id)).toHaveLength(new Set(cs.map((c) => c.id)).size)
      // different people do not pool
      expect(kind(detectConflicts([...load('Daniel', 2), ...load('Sixten', 2)], TODAY), 'overloaded-person')).toEqual([])
    })

    it('does not pool across weeks, skips done and past weeks, falls back to goal', () => {
      expect(kind(detectConflicts([...load('Daniel', 2), ...load('Daniel', 2, '2026-12-16')], TODAY), 'overloaded-person')).toEqual([])
      expect(kind(detectConflicts([...load('Daniel', 3), ms({ done: true, deadline: '2026-12-09', responsible: ['Daniel'] })], TODAY), 'overloaded-person')).toEqual([])
      expect(kind(detectConflicts(load('Daniel', 4, '2026-11-25'), TODAY), 'overloaded-person')).toEqual([])
      const goalOnly = Array.from({ length: 4 }, (_, i) => ms({ title: `G${i}`, goal: '2026-12-09', responsible: ['Daniel'] }))
      expect(kind(detectConflicts(goalOnly, TODAY), 'overloaded-person')).toHaveLength(1)
    })

    it('honours maxPerPersonPerWeek', () => {
      expect(kind(detectConflicts(load('Daniel', 2), TODAY, { maxPerPersonPerWeek: 1 }), 'overloaded-person')).toHaveLength(1)
      expect(kind(detectConflicts(load('Daniel', 5), TODAY, { maxPerPersonPerWeek: 5 }), 'overloaded-person')).toEqual([])
    })
  })

  describe('output', () => {
    it('sorts by severity (high, medium, low), then date, then id; ids are unique', () => {
      const b = ms({ title: 'B', deadline: '2026-12-20' })
      const items = [
        ...Array.from({ length: 4 }, (_, i) => ms({ title: `P${i}`, deadline: '2026-12-09', responsible: ['Daniel'] })), // low
        ms({ title: 'late2', deadline: '2026-11-20' }), // medium, later date
        ms({ title: 'late1', deadline: '2026-11-10' }), // medium, earlier date
        ms({ title: 'late3', deadline: '2026-11-10' }), // medium, same date
        ms({ title: 'A', deadline: '2026-12-10', dependsOn: [b.key] }), // high dependency-order
        b,
      ]
      const cs = detectConflicts(items, TODAY)
      const rank = { high: 0, medium: 1, low: 2 }
      expect(cs.map((c) => c.severity)).toEqual([...cs.map((c) => c.severity)].sort((x, y) => rank[x] - rank[y]))
      expect(cs[0].kind).toBe('dependency-order')
      expect(cs[cs.length - 1].kind).toBe('overloaded-person')
      const overdue = kind(cs, 'overdue')
      expect(overdue.map((c) => c.date)).toEqual(['2026-11-10', '2026-11-10', '2026-11-20'])
      expect(overdue[0].id < overdue[1].id).toBe(true)
      expect(new Set(cs.map((c) => c.id)).size).toBe(cs.length)
    })

    it('is deterministic and does not mutate its input', () => {
      const items = [ms({ deadline: '2026-11-20' }), ms({ goal: '2026-12-20', deadline: '2026-12-10' })]
      const copy = structuredClone(items)
      expect(detectConflicts(items, TODAY)).toEqual(detectConflicts([...items].reverse(), TODAY))
      expect(items).toEqual(copy)
    })
  })
})
