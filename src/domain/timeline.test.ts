import { describe, it, expect } from 'vitest'
import {
  PX_PER_DAY,
  dayOffset,
  formatDate,
  groupByTeam,
  milestoneSpan,
  milestoneStatus,
  ticks,
  timeRange,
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
  it('is 40 / 12 / 4 for week / month / season', () => {
    expect(PX_PER_DAY).toEqual({ week: 40, month: 12, season: 4 })
  })
})

describe('milestoneStatus', () => {
  it.each([
    ['done', ms({ done: true, deadline: '2026-10-20' }), 'done'],
    ['overdue (deadline passed, not done)', ms({ deadline: '2026-09-30' }), 'overdue'],
    ['open (deadline in the future)', ms({ deadline: '2026-10-20' }), 'open'],
    ['done wins over overdue', ms({ done: true, deadline: '2026-09-01' }), 'done'],
    ['goal past but deadline future → open', ms({ goal: '2026-09-01', deadline: '2026-10-20' }), 'open'],
    ['no deadline (only past goal) → open', ms({ goal: '2026-09-01' }), 'open'],
    ['deadline == today → open', ms({ deadline: TODAY }), 'open'],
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

describe('ticks', () => {
  it('week/month zoom: every Monday in range, labelled "d MMM"', () => {
    const range = { start: '2026-09-01', end: '2026-09-30' } // Tue → Wed
    const expected = [
      { date: '2026-09-07', label: '7 Sep' },
      { date: '2026-09-14', label: '14 Sep' },
      { date: '2026-09-21', label: '21 Sep' },
      { date: '2026-09-28', label: '28 Sep' },
    ]
    expect(ticks(range, 'week')).toEqual(expected)
    expect(ticks(range, 'month')).toEqual(expected)
  })

  it('is inclusive of range start and end', () => {
    expect(ticks({ start: '2026-09-07', end: '2026-09-21' }, 'week').map((t) => t.date)).toEqual([
      '2026-09-07',
      '2026-09-14',
      '2026-09-21',
    ])
    expect(ticks({ start: '2026-09-01', end: '2026-11-01' }, 'season').map((t) => t.date)).toEqual([
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
    ])
  })

  it('season zoom: 1st of each month, labelled "MMM yyyy"', () => {
    expect(ticks({ start: '2026-11-15', end: '2027-02-10' }, 'season')).toEqual([
      { date: '2026-12-01', label: 'Dec 2026' },
      { date: '2027-01-01', label: 'Jan 2027' },
      { date: '2027-02-01', label: 'Feb 2027' },
    ])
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
