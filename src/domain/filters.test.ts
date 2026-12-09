import { describe, it, expect } from 'vitest'
import { applyFilters, matchesQuery, parseHash, peopleOf, teamsOf, toHash, type Filters, type View } from './filters'
import type { Milestone } from './types'

const TODAY = '2026-12-04' // a Friday

const NONE: Filters = { teams: [], relevance: [], status: [], person: '', q: '' }
const f = (p: Partial<Filters> = {}): Filters => ({ ...NONE, ...p })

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
const titles = (list: Milestone[]) => list.map((m) => m.title)

describe('parseHash', () => {
  it('returns the defaults for an empty hash', () => {
    expect(parseHash('')).toEqual({ view: 'timeline', filters: NONE })
    expect(parseHash('#')).toEqual({ view: 'timeline', filters: NONE })
  })

  it('parses the full example from the issue', () => {
    expect(parseHash('#view=upcoming&team=Aero,HR&range=2w&status=open&rel=Car-critical&who=Daniel&q=brake')).toEqual({
      view: 'upcoming',
      filters: { teams: ['Aero', 'HR'], range: '2w', status: ['open'], relevance: ['Car-critical'], person: 'Daniel', q: 'brake' },
    })
  })

  it('accepts the hash with or without the leading #', () => {
    expect(parseHash('view=upcoming').view).toBe('upcoming')
    expect(parseHash('#view=upcoming').view).toBe('upcoming')
  })

  it('decodes percent-encoded values', () => {
    const { filters } = parseHash('#team=Vehicle%20Dynamics,Internal%20Systems&q=front%20wing')
    expect(filters.teams).toEqual(['Vehicle Dynamics', 'Internal Systems'])
    expect(filters.q).toBe('front wing')
  })

  it('ignores unknown keys and invalid values, keeping valid ones', () => {
    expect(parseHash('#foo=bar&view=nope&range=decade&status=open,weird&rel=Team,Huge&team=Aero')).toEqual({
      view: 'timeline',
      filters: f({ teams: ['Aero'], status: ['open'], relevance: ['Team'] }),
    })
  })

  it('never throws on garbage', () => {
    for (const h of ['#%', '#=&&=', '#team=%E0%A4%A', '###', '#view', '#&&&', '#q=%zz', 'x'.repeat(5000)]) {
      expect(() => parseHash(h)).not.toThrow()
    }
    expect(parseHash('#view').view).toBe('timeline')
  })

  it('drops empty list items', () => {
    expect(parseHash('#team=Aero,,HR,').filters.teams).toEqual(['Aero', 'HR'])
  })
})

describe('toHash', () => {
  it('is empty-ish for the default view and default filters', () => {
    expect(['', '#']).toContain(toHash('timeline', NONE))
  })

  it('omits view=timeline but writes view=upcoming', () => {
    expect(toHash('timeline', f({ q: 'x' }))).not.toContain('view=')
    expect(toHash('upcoming', NONE)).toBe('#view=upcoming')
  })

  it('writes the issue example in the documented key order', () => {
    expect(
      toHash('upcoming', { teams: ['Aero', 'HR'], range: '2w', status: ['open'], relevance: ['Car-critical'], person: 'Daniel', q: 'brake' }),
    ).toBe('#view=upcoming&team=Aero,HR&range=2w&status=open&rel=Car-critical&who=Daniel&q=brake')
  })

  it('omits every default field individually', () => {
    expect(toHash('timeline', f({ teams: ['Aero'] }))).toBe('#team=Aero')
    expect(toHash('timeline', f({ range: 'season' }))).toBe('#range=season')
    expect(toHash('timeline', f({ person: 'Daniel' }))).toBe('#who=Daniel')
  })

  it('encodes spaces and separators so values survive a round-trip', () => {
    const filters = f({ teams: ['Vehicle Dynamics'], q: 'a&b=c #1' })
    const hash = toHash('timeline', filters)
    expect(hash).not.toMatch(/ /)
    expect(parseHash(hash)).toEqual({ view: 'timeline', filters })
  })
})

describe('conflicts view in the hash', () => {
  it('parses and writes view=conflicts', () => {
    expect(parseHash('#view=conflicts').view).toBe('conflicts')
    expect(toHash('conflicts', NONE)).toBe('#view=conflicts')
  })
})

describe('parseHash / toHash round-trip', () => {
  it.each<[View, Filters]>([
    ['timeline', NONE],
    ['upcoming', NONE],
    ['conflicts', NONE],
    ['conflicts', f({ teams: ['Aero'], status: ['overdue'], q: 'x' })],
    ['timeline', f({ teams: ['Aero', 'Vehicle Dynamics'] })],
    ['upcoming', f({ range: 'month', status: ['open', 'overdue'], relevance: ['Team', 'Cross-team'] })],
    ['timeline', f({ range: '2w', person: 'Daniel', q: 'brake pedal' })],
    ['upcoming', { teams: ['HR'], range: 'season', status: ['done'], relevance: ['Car-critical'], person: 'Sixten', q: 'x' }],
  ])('%s %j', (view, filters) => {
    expect(parseHash(toHash(view, filters))).toEqual({ view, filters })
  })
})

describe('teamsOf / peopleOf', () => {
  it('teamsOf returns the unique, sorted team names', () => {
    expect(teamsOf([ms({ team: 'HR' }), ms({ team: 'Aero' }), ms({ team: 'HR' }), ms({ team: 'Chassis' })])).toEqual([
      'Aero',
      'Chassis',
      'HR',
    ])
    expect(teamsOf([])).toEqual([])
  })

  it('peopleOf returns the unique, sorted people across all responsible lists', () => {
    expect(
      peopleOf([
        ms({ responsible: ['Sixten', 'Daniel'] }),
        ms({ responsible: [] }),
        ms({ responsible: ['Daniel', 'Mgmt'] }),
      ]),
    ).toEqual(['Daniel', 'Mgmt', 'Sixten'])
    expect(peopleOf([])).toEqual([])
  })
})

describe('applyFilters', () => {
  it('returns everything (same order) for default filters, including undated milestones', () => {
    const all = [ms({ title: 'a', goal: '2020-01-01' }), ms({ title: 'b' }), ms({ title: 'c', done: true })]
    expect(titles(applyFilters(all, NONE, TODAY))).toEqual(['a', 'b', 'c'])
  })

  it('does not mutate its input', () => {
    const all = [ms({ title: 'a', team: 'Aero' }), ms({ title: 'b', team: 'HR' })]
    applyFilters(all, f({ teams: ['HR'] }), TODAY)
    expect(titles(all)).toEqual(['a', 'b'])
  })

  describe('team', () => {
    it('is OR within the field', () => {
      const all = [ms({ title: 'a', team: 'Aero' }), ms({ title: 'b', team: 'HR' }), ms({ title: 'c', team: 'BAM' })]
      expect(titles(applyFilters(all, f({ teams: ['Aero', 'HR'] }), TODAY))).toEqual(['a', 'b'])
    })
  })

  describe('relevance', () => {
    it('is OR within the field and excludes milestones without relevance', () => {
      const all = [
        ms({ title: 'a', relevance: 'Team' }),
        ms({ title: 'b', relevance: 'Cross-team' }),
        ms({ title: 'c', relevance: 'Car-critical' }),
        ms({ title: 'd' }),
      ]
      expect(titles(applyFilters(all, f({ relevance: ['Cross-team', 'Car-critical'] }), TODAY))).toEqual(['b', 'c'])
    })
  })

  describe('status', () => {
    const all = [
      ms({ title: 'open', deadline: '2026-12-20' }),
      ms({ title: 'overdue', deadline: '2026-12-01' }),
      ms({ title: 'done', done: true, deadline: '2026-12-01' }),
    ]
    it('filters by derived status relative to today', () => {
      expect(titles(applyFilters(all, f({ status: ['open'] }), TODAY))).toEqual(['open'])
      expect(titles(applyFilters(all, f({ status: ['overdue'] }), TODAY))).toEqual(['overdue'])
      expect(titles(applyFilters(all, f({ status: ['done'] }), TODAY))).toEqual(['done'])
    })
    it('is OR within the field', () => {
      expect(titles(applyFilters(all, f({ status: ['open', 'overdue'] }), TODAY))).toEqual(['open', 'overdue'])
    })
  })

  describe('person', () => {
    const all = [
      ms({ title: 'a', responsible: ['Daniel', 'Sixten'] }),
      ms({ title: 'b', responsible: ['Daniela'] }),
      ms({ title: 'c', responsible: ['Mgmt'] }),
      ms({ title: 'd', responsible: [] }),
    ]
    it('matches a responsible entry exactly and case-insensitively', () => {
      expect(titles(applyFilters(all, f({ person: 'daniel' }), TODAY))).toEqual(['a'])
      expect(titles(applyFilters(all, f({ person: 'SIXTEN' }), TODAY))).toEqual(['a'])
    })
    it('does not do substring matching', () => {
      expect(titles(applyFilters(all, f({ person: 'Dan' }), TODAY))).toEqual([])
    })
  })

  describe('text search', () => {
    const all = [
      ms({ title: 'Front Wing', team: 'Aero' }),
      ms({ title: 'Brake pedal', team: 'Chassis', comment: 'Needs WING clearance' }),
      ms({ title: 'Budget', team: 'Wingmen' }),
      ms({ title: 'Other', team: 'HR' }),
    ]
    it('matches title, comment and team case-insensitively as a substring', () => {
      expect(titles(applyFilters(all, f({ q: 'wing' }), TODAY))).toEqual(['Front Wing', 'Brake pedal', 'Budget'])
    })
    it('does not search the responsible field', () => {
      expect(applyFilters([ms({ responsible: ['Wing'] })], f({ q: 'wing' }), TODAY)).toEqual([])
    })
    it('treats a blank query as no restriction', () => {
      expect(applyFilters(all, f({ q: '' }), TODAY)).toHaveLength(4)
    })
  })

  describe('combined', () => {
    it('is OR within a field and AND across fields', () => {
      const all = [
        ms({ title: 'a', team: 'Aero', relevance: 'Team', responsible: ['Daniel'] }),
        ms({ title: 'b', team: 'HR', relevance: 'Team', responsible: ['Daniel'] }),
        ms({ title: 'c', team: 'Aero', relevance: 'Cross-team', responsible: ['Daniel'] }),
        ms({ title: 'd', team: 'Aero', relevance: 'Team', responsible: ['Sixten'] }),
        ms({ title: 'e', team: 'BAM', relevance: 'Team', responsible: ['Daniel'] }),
      ]
      const out = applyFilters(all, f({ teams: ['Aero', 'HR'], relevance: ['Team'], person: 'Daniel' }), TODAY)
      expect(titles(out)).toEqual(['a', 'b'])
    })
  })

  describe('range', () => {
    const run = (m: Milestone, range: Filters['range']) => applyFilters([m], f({ range }), TODAY).length === 1

    it('2w covers today..today+14d inclusive (2026-12-04..2026-12-18)', () => {
      expect(run(ms({ deadline: '2026-12-04' }), '2w')).toBe(true)
      expect(run(ms({ deadline: '2026-12-18' }), '2w')).toBe(true)
      expect(run(ms({ deadline: '2026-12-19' }), '2w')).toBe(false)
      expect(run(ms({ deadline: '2026-12-03' }), '2w')).toBe(false)
    })

    it('month is the calendar month containing today (2026-12-01..2026-12-31)', () => {
      expect(run(ms({ goal: '2026-12-01' }), 'month')).toBe(true)
      expect(run(ms({ goal: '2026-12-31' }), 'month')).toBe(true)
      expect(run(ms({ goal: '2026-11-30' }), 'month')).toBe(false)
      expect(run(ms({ goal: '2027-01-01' }), 'month')).toBe(false)
    })

    it('season is 1 Sep..31 Aug containing today (2026-09-01..2027-08-31)', () => {
      expect(run(ms({ goal: '2026-09-01' }), 'season')).toBe(true)
      expect(run(ms({ goal: '2027-08-31' }), 'season')).toBe(true)
      expect(run(ms({ goal: '2026-08-31' }), 'season')).toBe(false)
      expect(run(ms({ goal: '2027-09-01' }), 'season')).toBe(false)
    })

    it('season before 1 Sep belongs to the season that started the previous year', () => {
      const out = applyFilters(
        [ms({ title: 'in', goal: '2026-09-01' }), ms({ title: 'out', goal: '2026-08-31' })],
        f({ range: 'season' }),
        '2027-03-15',
      )
      expect(titles(out)).toEqual(['in'])
      const next = applyFilters([ms({ title: 'x', goal: '2027-09-01' })], f({ range: 'season' }), '2027-09-01')
      expect(titles(next)).toEqual(['x'])
    })

    it('month handles a leap-year February', () => {
      const out = applyFilters(
        [ms({ title: 'in', goal: '2028-02-29' }), ms({ title: 'out', goal: '2028-03-01' })],
        f({ range: 'month' }),
        '2028-02-10',
      )
      expect(titles(out)).toEqual(['in'])
    })

    it('keeps a milestone whose goal–deadline span overlaps the range even if both ends are outside', () => {
      expect(run(ms({ goal: '2026-11-20', deadline: '2027-01-15' }), 'month')).toBe(true)
    })

    it('keeps a milestone whose span only touches the range boundary', () => {
      expect(run(ms({ goal: '2026-11-20', deadline: '2026-12-01' }), 'month')).toBe(true)
      expect(run(ms({ goal: '2026-11-20', deadline: '2026-11-30' }), 'month')).toBe(false)
    })

    it('uses the single date when only goal or only deadline is set', () => {
      expect(run(ms({ goal: '2026-12-10' }), 'month')).toBe(true)
      expect(run(ms({ deadline: '2026-12-10' }), 'month')).toBe(true)
    })

    it('drops undated milestones when a range is set, keeps them otherwise', () => {
      const undated = ms({ title: 'undated' })
      expect(applyFilters([undated], f({ range: '2w' }), TODAY)).toEqual([])
      expect(applyFilters([undated], f(), TODAY)).toEqual([undated])
    })

    it('includes done and overdue milestones that fall in the range (status is a separate filter)', () => {
      expect(run(ms({ done: true, deadline: '2026-12-02' }), 'month')).toBe(true)
    })
  })
})

describe('range=week (This week, Monday-Sunday)', () => {
  // TODAY is Friday 2026-12-04, so the week is 2026-11-30 .. 2026-12-06
  const run = (m: Milestone, today = TODAY) => applyFilters([m], f({ range: 'week' }), today).length === 1

  it('parses #range=week and writes it back', () => {
    expect(parseHash('#range=week').filters.range).toBe('week')
    expect(toHash('timeline', f({ range: 'week' }))).toBe('#range=week')
    expect(toHash('upcoming', f({ teams: ['Aero'], range: 'week' }))).toBe('#view=upcoming&team=Aero&range=week')
  })

  it('round-trips through the hash', () => {
    const filters = f({ teams: ['HR'], range: 'week', status: ['open'] })
    expect(parseHash(toHash('upcoming', filters))).toEqual({ view: 'upcoming', filters })
  })

  it('covers Monday 2026-11-30 through Sunday 2026-12-06 inclusive', () => {
    expect(run(ms({ deadline: '2026-11-30' }))).toBe(true)
    expect(run(ms({ deadline: '2026-12-06' }))).toBe(true)
    expect(run(ms({ deadline: '2026-11-29' }))).toBe(false)
    expect(run(ms({ deadline: '2026-12-07' }))).toBe(false)
  })

  it('includes earlier days of this week, unlike 2w', () => {
    expect(run(ms({ goal: '2026-12-01' }))).toBe(true)
  })

  it('keeps a milestone whose goal-deadline span overlaps the week', () => {
    expect(run(ms({ goal: '2026-11-20', deadline: '2026-12-20' }))).toBe(true)
  })

  it('drops undated milestones', () => {
    expect(run(ms({}))).toBe(false)
  })

  it('on a Monday the week starts that day; on a Sunday it ends that day', () => {
    expect(run(ms({ deadline: '2026-11-29' }), '2026-11-30')).toBe(false)
    expect(run(ms({ deadline: '2026-12-06' }), '2026-11-30')).toBe(true)
    expect(run(ms({ deadline: '2026-11-30' }), '2026-12-06')).toBe(true)
    expect(run(ms({ deadline: '2026-12-07' }), '2026-12-06')).toBe(false)
  })
})

describe('matchesQuery', () => {
  const m = { title: 'Brake test', team: 'Chassis', comment: 'rig booked', responsible: ['Sixten'] } as Milestone
  it('matches title, team and comment case-insensitively; empty matches all', () => {
    expect(matchesQuery(m, 'BRAKE')).toBe(true)
    expect(matchesQuery(m, 'chassis')).toBe(true)
    expect(matchesQuery(m, 'rig')).toBe(true)
    expect(matchesQuery(m, '  ')).toBe(true)
    expect(matchesQuery(m, 'wing')).toBe(false)
  })
})
