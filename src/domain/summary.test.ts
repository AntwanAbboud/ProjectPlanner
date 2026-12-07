import { describe, it, expect } from 'vitest'
import { summarize } from './summary'
import type { Milestone } from './types'

const TODAY = '2026-12-04' // Friday; week is Mon 2026-11-30 .. Sun 2026-12-06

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
const due = (list: Milestone[], today = TODAY) => summarize(list, 0, today).dueThisWeek

describe('summarize', () => {
  it('returns zeros and moved: null for no milestones', () => {
    expect(summarize([], 0, TODAY)).toEqual({ dueThisWeek: 0, overdue: 0, pastGoal: 0, conflicts: 0, moved: null })
  })

  it('passes the conflict count through and always reports moved as null', () => {
    const s = summarize([ms({ deadline: '2026-12-05' })], 7, TODAY)
    expect(s.conflicts).toBe(7)
    expect(s.moved).toBeNull()
  })

  describe('overdue vs pastGoal (disjoint)', () => {
    it('counts past-deadline as overdue and past-goal-only as pastGoal, never both', () => {
      const s = summarize(
        [
          ms({ goal: '2026-11-01', deadline: '2026-11-20' }), // past deadline (and goal) → overdue
          ms({ deadline: '2026-11-20' }), // overdue
          ms({ goal: '2026-11-01', deadline: '2027-01-10' }), // past goal only
          ms({ goal: '2026-11-01' }), // past goal only
          ms({ goal: '2026-11-01', deadline: '2026-11-20', done: true }), // done: neither
          ms({ goal: '2027-01-01', deadline: '2027-02-01' }), // upcoming: neither
        ],
        0,
        TODAY,
      )
      expect(s.overdue).toBe(2)
      expect(s.pastGoal).toBe(2)
    })
  })

  describe('dueThisWeek', () => {
    it('counts today and the Sunday of this Monday-start week (inclusive)', () => {
      expect(due([ms({ deadline: '2026-12-04' })])).toBe(1)
      expect(due([ms({ deadline: '2026-12-06' })])).toBe(1)
    })

    it('excludes the next Monday', () => {
      expect(due([ms({ deadline: '2026-12-07' })])).toBe(0)
    })

    it('excludes past dates, even earlier this week', () => {
      expect(due([ms({ deadline: '2026-12-03' }), ms({ deadline: '2026-11-30' })])).toBe(0)
    })

    it('excludes done milestones', () => {
      expect(due([ms({ deadline: '2026-12-05', done: true, doneDate: '2026-12-01' })])).toBe(0)
    })

    it('uses the goal when there is no deadline', () => {
      expect(due([ms({ goal: '2026-12-05' })])).toBe(1)
      expect(due([ms({ goal: '2026-12-07' })])).toBe(0)
    })

    it('prefers the deadline over the goal when both exist', () => {
      expect(due([ms({ goal: '2026-12-05', deadline: '2026-12-20' })])).toBe(0)
      expect(due([ms({ goal: '2026-12-20', deadline: '2026-12-05' })])).toBe(1)
    })

    it('ignores undated milestones', () => {
      expect(due([ms({})])).toBe(0)
    })

    it('counts each matching milestone once', () => {
      const list = [
        ms({ deadline: '2026-12-04' }),
        ms({ deadline: '2026-12-05', team: 'HR' }),
        ms({ goal: '2026-12-06' }),
        ms({ deadline: '2026-12-07' }),
      ]
      expect(due(list)).toBe(3)
    })

    it('on a Monday the week runs that Monday..Sunday', () => {
      const monday = '2026-11-30'
      expect(due([ms({ deadline: '2026-11-30' })], monday)).toBe(1)
      expect(due([ms({ deadline: '2026-12-06' })], monday)).toBe(1)
      expect(due([ms({ deadline: '2026-12-07' })], monday)).toBe(0)
    })

    it('on a Sunday the week ends that same day', () => {
      const sunday = '2026-12-06'
      expect(due([ms({ deadline: '2026-12-06' })], sunday)).toBe(1)
      expect(due([ms({ deadline: '2026-12-07' })], sunday)).toBe(0)
    })
  })

  describe('overdue', () => {
    it('counts open milestones whose deadline has passed', () => {
      const list = [ms({ deadline: '2026-12-03' }), ms({ deadline: '2026-11-01', goal: '2026-10-01' })]
      expect(summarize(list, 0, TODAY).overdue).toBe(2)
    })

    it('does not count done, due-today, future or undated milestones', () => {
      const list = [
        ms({ deadline: '2026-12-03', done: true }),
        ms({ deadline: '2026-12-04' }),
        ms({ deadline: '2026-12-10' }),
        ms({ goal: '2026-11-01' }), // goal alone never makes a milestone overdue
        ms({}),
      ]
      expect(summarize(list, 0, TODAY).overdue).toBe(0)
    })

    it('an overdue milestone is not due this week', () => {
      const s = summarize([ms({ deadline: '2026-12-03' })], 0, TODAY)
      expect(s.overdue).toBe(1)
      expect(s.dueThisWeek).toBe(0)
    })
  })
})
