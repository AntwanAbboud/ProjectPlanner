import { describe, it, expect } from 'vitest'
import {
  PX_PER_DAY,
  dayOffset,
  formatDate,
  groupByTeam,
  milestoneSpan,
  milestoneStatus,
  timeRange,
  clampPpd,
  presetFor,
  monthCells,
  weekCells,
  weekendDays,
} from './timeline'
import type { Milestone } from './types'

const TODAY = '2026-10-01'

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

describe('PX_PER_DAY', () => {
  it('is 60 / 24 / 9 / 4 for 2weeks / month / quarter / season', () => {
    expect(PX_PER_DAY).toEqual({ '2weeks': 60, month: 24, quarter: 9, season: 4 })
  })
})

describe('clampPpd', () => {
  it('clamps to [2, 80]', () => {
    expect(clampPpd(1)).toBe(2)
    expect(clampPpd(-5)).toBe(2)
    expect(clampPpd(100)).toBe(80)
    expect(clampPpd(2)).toBe(2)
    expect(clampPpd(80)).toBe(80)
    expect(clampPpd(24.5)).toBe(24.5)
  })
})

describe('presetFor', () => {
  it('returns the preset on an exact match', () => {
    expect(presetFor(60)).toBe('2weeks')
    expect(presetFor(24)).toBe('month')
    expect(presetFor(9)).toBe('quarter')
    expect(presetFor(4)).toBe('season')
  })

  it('returns undefined otherwise', () => {
    expect(presetFor(24.0001)).toBeUndefined()
    expect(presetFor(10)).toBeUndefined()
    expect(presetFor(0)).toBeUndefined()
  })
})

describe('milestoneStatus', () => {
  it.each([
    ['done', ms({ done: true, deadline: '2026-10-20' }), 'done'],
    ['overdue (deadline passed, not done)', ms({ deadline: '2026-09-30' }), 'overdue'],
    ['open (deadline in the future)', ms({ deadline: '2026-10-20' }), 'open'],
    ['done wins over overdue', ms({ done: true, deadline: '2026-09-01' }), 'done'],
    ['goal past but deadline future → behind', ms({ goal: '2026-09-01', deadline: '2026-10-20' }), 'behind'],
    ['no deadline (only past goal) → behind', ms({ goal: '2026-09-01' }), 'behind'],
    ['deadline == today → open', ms({ deadline: TODAY }), 'open'],
    ['goal == today → open', ms({ goal: TODAY, deadline: '2026-10-20' }), 'open'],
    ['goal future → open', ms({ goal: '2026-10-10' }), 'open'],
    ['past goal and past deadline → overdue', ms({ goal: '2026-09-01', deadline: '2026-09-15' }), 'overdue'],
  ] as const)('%s', (_name, m, expected) => {
    expect(milestoneStatus(m, TODAY)).toBe(expected)
  })
})

describe('milestoneSpan', () => {
  it('spans goal → deadline when both exist', () => {
    expect(milestoneSpan(ms({ goal: '2026-10-01', deadline: '2026-10-15' }))).toEqual({
      start: '2026-10-01',
      end: '2026-10-15',
    })
  })

  it('is a single day when only goal or only deadline exists', () => {
    expect(milestoneSpan(ms({ goal: '2026-10-01' }))).toEqual({ start: '2026-10-01', end: '2026-10-01' })
    expect(milestoneSpan(ms({ deadline: '2026-10-15' }))).toEqual({ start: '2026-10-15', end: '2026-10-15' })
  })

  it('is undefined without any date', () => {
    expect(milestoneSpan(ms())).toBeUndefined()
  })

  it('uses min/max when goal is after deadline', () => {
    expect(milestoneSpan(ms({ goal: '2026-10-20', deadline: '2026-10-05' }))).toEqual({
      start: '2026-10-05',
      end: '2026-10-20',
    })
  })
})

describe('timeRange', () => {
  it('covers all spans, padded 7 days each side', () => {
    const r = timeRange(
      [ms({ goal: '2026-10-05', deadline: '2026-10-20' }), ms({ deadline: '2026-11-03' }), ms()],
      TODAY,
    )
    expect(r).toEqual({ start: '2026-09-24', end: '2026-11-10' })
  })

  it('includes today even when it lies outside the data', () => {
    expect(timeRange([ms({ goal: '2026-11-10' })], TODAY)).toEqual({ start: '2026-09-24', end: '2026-11-17' })
    expect(timeRange([ms({ goal: '2026-08-01' })], TODAY)).toEqual({ start: '2026-07-25', end: '2026-10-08' })
  })

  it('works with no milestones (today ± 7 days)', () => {
    expect(timeRange([], TODAY)).toEqual({ start: '2026-09-24', end: '2026-10-08' })
  })
})

describe('dayOffset', () => {
  it('counts calendar days', () => {
    expect(dayOffset('2026-10-01', '2026-10-01')).toBe(0)
    expect(dayOffset('2026-10-11', '2026-10-01')).toBe(10)
    expect(dayOffset('2026-09-30', '2026-10-01')).toBe(-1)
  })

  it('is not skewed by DST changes', () => {
    expect(dayOffset('2026-10-26', '2026-10-24')).toBe(2) // EU DST ends 2026-10-25
    expect(dayOffset('2026-03-30', '2026-03-28')).toBe(2) // EU DST starts 2026-03-29
  })
})

describe('monthCells', () => {
  it('lists the first of each month across a year boundary, labelled "MMM yyyy"', () => {
    expect(monthCells({ start: '2026-11-01', end: '2027-02-10' })).toEqual([
      { date: '2026-11-01', label: 'Nov 2026' },
      { date: '2026-12-01', label: 'Dec 2026' },
      { date: '2027-01-01', label: 'Jan 2027' },
      { date: '2027-02-01', label: 'Feb 2027' },
    ])
  })

  it('still lists every later month when the range starts mid-month', () => {
    const cells = monthCells({ start: '2026-11-15', end: '2027-02-10' })
    expect(cells).toContainEqual({ date: '2026-12-01', label: 'Dec 2026' })
    expect(cells).toContainEqual({ date: '2027-01-01', label: 'Jan 2027' })
    expect(cells).toContainEqual({ date: '2027-02-01', label: 'Feb 2027' })
    expect(cells.some((c) => c.date > '2027-02-10')).toBe(false)
  })
})

describe('weekCells', () => {
  it('lists Mondays with ISO week numbers around week 53 / week 1', () => {
    expect(weekCells({ start: '2026-12-28', end: '2027-01-11' })).toEqual([
      { date: '2026-12-28', week: 53 },
      { date: '2027-01-04', week: 1 },
      { date: '2027-01-11', week: 2 },
    ])
  })

  it('only returns Mondays', () => {
    const cells = weekCells({ start: '2026-09-07', end: '2026-10-05' })
    expect(cells.map((c) => c.date)).toEqual(['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05'])
    expect(cells.map((c) => c.week)).toEqual([37, 38, 39, 40, 41])
  })

  it('does not return Mondays after the range end', () => {
    expect(weekCells({ start: '2026-09-07', end: '2026-09-13' }).map((c) => c.date)).toEqual(['2026-09-07'])
  })
})

describe('weekendDays', () => {
  it('lists every Saturday in the range, inclusive of both ends', () => {
    expect(weekendDays({ start: '2026-10-03', end: '2026-10-17' })).toEqual(['2026-10-03', '2026-10-10', '2026-10-17'])
  })

  it('has none outside the range', () => {
    expect(weekendDays({ start: '2026-10-01', end: '2026-10-20' })).toEqual(['2026-10-03', '2026-10-10', '2026-10-17'])
    expect(weekendDays({ start: '2026-10-05', end: '2026-10-09' })).toEqual([])
  })
})

describe('groupByTeam', () => {
  it('groups in first-seen team order, keeping milestone order', () => {
    const [c1, a1, c2, h1] = [ms({ team: 'Chassis' }), ms({ team: 'Aero' }), ms({ team: 'Chassis' }), ms({ team: 'HR' })]
    expect(groupByTeam([c1, a1, c2, h1])).toEqual([
      { team: 'Chassis', milestones: [c1, c2] },
      { team: 'Aero', milestones: [a1] },
      { team: 'HR', milestones: [h1] },
    ])
  })
})

describe('formatDate', () => {
  it('formats as "d MMM yyyy"', () => {
    expect(formatDate('2026-09-30')).toBe('30 Sep 2026')
    expect(formatDate('2027-01-05')).toBe('5 Jan 2027')
  })
})
