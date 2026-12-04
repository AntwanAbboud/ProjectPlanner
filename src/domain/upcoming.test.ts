import { describe, it, expect } from 'vitest'
import { upcomingByWeek } from './upcoming'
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
const titles = (g: { milestones: Milestone[] }) => g.milestones.map((m) => m.title)

describe('upcomingByWeek', () => {
  it('returns [] for no milestones', () => {
    expect(upcomingByWeek([], TODAY, 4)).toEqual([])
  })

  it('groups by Monday-start week, including the current week', () => {
    const out = upcomingByWeek(
      [ms({ title: 'thisweek', deadline: '2026-12-06' }), ms({ title: 'next', deadline: '2026-12-08' })],
      TODAY,
      4,
    )
    expect(out.map((g) => g.weekStart)).toEqual(['2026-11-30', '2026-12-07'])
    expect(out.map(titles)).toEqual([['thisweek'], ['next']])
  })

  it('puts Sunday in the week that started the previous Monday', () => {
    const out = upcomingByWeek([ms({ title: 'sun', deadline: '2026-12-06' }), ms({ title: 'mon', deadline: '2026-12-07' })], TODAY, 4)
    expect(out).toEqual([
      { weekStart: '2026-11-30', milestones: [expect.objectContaining({ title: 'sun' })] },
      { weekStart: '2026-12-07', milestones: [expect.objectContaining({ title: 'mon' })] },
    ])
  })

  it('uses the deadline, falling back to the goal when there is no deadline', () => {
    const out = upcomingByWeek(
      [
        ms({ title: 'both', goal: '2026-12-02', deadline: '2026-12-15' }),
        ms({ title: 'goal-only', goal: '2026-12-09' }),
      ],
      TODAY,
      4,
    )
    expect(out.map((g) => g.weekStart)).toEqual(['2026-12-07', '2026-12-14'])
    expect(out.map(titles)).toEqual([['goal-only'], ['both']])
  })

  it('sorts milestones within a week by date, then stays stable for ties', () => {
    const out = upcomingByWeek(
      [
        ms({ title: 'c', deadline: '2026-12-10' }),
        ms({ title: 'a', deadline: '2026-12-08' }),
        ms({ title: 'b1', deadline: '2026-12-09' }),
        ms({ title: 'b2', deadline: '2026-12-09' }),
      ],
      TODAY,
      4,
    )
    expect(out).toHaveLength(1)
    expect(titles(out[0])).toEqual(['a', 'b1', 'b2', 'c'])
  })

  it('sorts weeks ascending regardless of input order', () => {
    const out = upcomingByWeek([ms({ deadline: '2026-12-22' }), ms({ deadline: '2026-12-08' })], TODAY, 4)
    expect(out.map((g) => g.weekStart)).toEqual(['2026-12-07', '2026-12-21'])
  })

  it('omits empty weeks', () => {
    const out = upcomingByWeek([ms({ deadline: '2026-12-05' }), ms({ deadline: '2026-12-22' })], TODAY, 4)
    expect(out.map((g) => g.weekStart)).toEqual(['2026-11-30', '2026-12-21'])
  })

  it('excludes done milestones', () => {
    expect(upcomingByWeek([ms({ done: true, deadline: '2026-12-10' })], TODAY, 4)).toEqual([])
  })

  it('excludes overdue milestones (date before today), even earlier in the current week', () => {
    expect(upcomingByWeek([ms({ deadline: '2026-12-03' }), ms({ deadline: '2026-11-01' })], TODAY, 4)).toEqual([])
  })

  it('includes a milestone due today', () => {
    const out = upcomingByWeek([ms({ title: 'today', deadline: TODAY })], TODAY, 4)
    expect(out).toHaveLength(1)
    expect(out[0].weekStart).toBe('2026-11-30')
  })

  it('excludes milestones with neither goal nor deadline', () => {
    expect(upcomingByWeek([ms()], TODAY, 4)).toEqual([])
  })

  it('weeks=1 covers only the current week (today..Sunday 2026-12-06)', () => {
    const out = upcomingByWeek(
      [ms({ title: 'in', deadline: '2026-12-06' }), ms({ title: 'out', deadline: '2026-12-07' })],
      TODAY,
      1,
    )
    expect(out.map(titles)).toEqual([['in']])
  })

  it('weeks=N covers N Monday-start weeks including the current one', () => {
    // weeks=2 -> weeks starting 2026-11-30 and 2026-12-07; ends Sunday 2026-12-13
    const out = upcomingByWeek(
      [ms({ title: 'in', deadline: '2026-12-13' }), ms({ title: 'out', deadline: '2026-12-14' })],
      TODAY,
      2,
    )
    expect(out.map(titles)).toEqual([['in']])
  })

  it('weeks=0 returns nothing', () => {
    expect(upcomingByWeek([ms({ deadline: '2026-12-10' })], TODAY, 0)).toEqual([])
  })

  it('handles week starts across a year boundary', () => {
    const out = upcomingByWeek([ms({ deadline: '2027-01-01' })], TODAY, 6)
    expect(out.map((g) => g.weekStart)).toEqual(['2026-12-28'])
  })

  it('when today is a Monday the current week starts today', () => {
    const out = upcomingByWeek([ms({ deadline: '2026-12-07' })], '2026-12-07', 2)
    expect(out.map((g) => g.weekStart)).toEqual(['2026-12-07'])
  })
})
