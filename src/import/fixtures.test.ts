// @vitest-environment node
/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { ImportResult, Milestone } from '../domain/types'
import { parseTab } from './parseTab'
import { parseTabs, tabNameFromFilename } from './parseTabs'

// Real exports of "Milestones ER27". Row numbers below are spreadsheet rows
// (a quoted multi-line cell counts as one row), counted independently with Python.
const FIXTURES_DIR = fileURLToPath(new URL('../../test_milestones/', import.meta.url))

const EXPECTED = [
  { file: 'Milestones ER27 - Aero.csv', team: 'Aero', count: 54 },
  { file: 'Milestones ER27 - Chassis.csv', team: 'Chassis', count: 46 },
  { file: 'Milestones ER27 - Electronics.csv', team: 'Electronics', count: 127 },
  { file: 'Milestones ER27 - Organisation.csv', team: 'Organisation', count: 29 },
] as const

type Team = (typeof EXPECTED)[number]['team']

function read(file: string): string {
  return readFileSync(FIXTURES_DIR + file, 'utf8')
}

const results = Object.fromEntries(
  EXPECTED.map(({ file, team }) => [team, parseTab(read(file), tabNameFromFilename(file))]),
) as Record<Team, ImportResult>

function find(team: Team, title: string): Milestone {
  const m = results[team].milestones.find((x) => x.title.trim() === title)
  expect(m, `${team}: "${title}"`).toBeDefined()
  return m as Milestone
}

function hasWarningAt(team: Team, row: number): boolean {
  return results[team].warnings.some((w) => w.tab === team && w.row === row)
}

const DATE = /^\d{4}-\d{2}-\d{2}$/

describe('fixtures', () => {
  it('contains every expected fixture file', () => {
    const files = readdirSync(FIXTURES_DIR)
    for (const { file } of EXPECTED) expect(files).toContain(file)
  })

  describe.each(EXPECTED)('$team', ({ team, count }) => {
    const result = () => results[team]

    it(`reads ${count} milestones`, () => {
      expect(result().milestones).toHaveLength(count)
    })

    it('sets team and source.tab for every milestone', () => {
      for (const m of result().milestones) {
        expect(m.team).toBe(team)
        expect(m.source.tab).toBe(team)
      }
    })

    it('has no empty titles', () => {
      for (const m of result().milestones) expect(m.title.trim()).not.toBe('')
    })

    it('normalises every date to YYYY-MM-DD', () => {
      for (const m of result().milestones) {
        for (const d of [m.goal, m.deadline, m.doneDate, m.originalGoal]) {
          if (d !== undefined) expect(d).toMatch(DATE)
        }
      }
    })

    it('has warnings that point at this tab', () => {
      for (const w of result().warnings) expect(w.tab).toBe(team)
    })
  })

  it('parseTabs over all fixtures combines every tab', () => {
    const files = EXPECTED.map(({ file }) => ({ name: file, text: read(file) }))
    const result = parseTabs(files)
    expect(result.milestones).toHaveLength(54 + 46 + 127 + 29)
    expect(new Set(result.milestones.map((m) => m.team))).toEqual(
      new Set(['Aero', 'Chassis', 'Electronics', 'Organisation']),
    )
  })
})

describe('Aero fixture', () => {
  it('maps a regular row', () => {
    expect(find('Aero', 'Conceptual done')).toMatchObject({
      goal: '2026-09-06',
      deadline: '2026-09-12',
      responsible: ['Rasmus', 'Managment'],
      done: true,
      doneDate: '2026-09-21',
      source: { tab: 'Aero', row: 5 },
    })
  })

  it('does not leak the trailing unnamed "a" column into comment', () => {
    expect(find('Aero', 'Conceptual done').comment || undefined).toBeUndefined()
  })

  it('keeps the "tbd" row with undefined dates and warns', () => {
    const m = find('Aero', 'Test layup done')
    expect(m.goal).toBeUndefined()
    expect(m.deadline).toBeUndefined()
    expect(m.responsible).toEqual(['Prodcution'])
    expect(hasWarningAt('Aero', 54)).toBe(true)
  })

  it.each([41, 50, 51, 52, 53])('warns on titleless row %i that has dates', (row) => {
    expect(hasWarningAt('Aero', row)).toBe(true)
    expect(results.Aero.milestones.some((m) => m.source.row === row)).toBe(false)
  })

  it('does not warn on FALSE-only spacer rows', () => {
    // Rows 63+ are spacer rows (FALSE plus the unnamed "a" column).
    expect(results.Aero.warnings.filter((w) => w.row >= 63)).toEqual([])
  })
})

describe('Chassis fixture', () => {
  it('maps "Responsible?" to responsible', () => {
    expect(find('Chassis', 'Introduction to Drive, BOM, etc')).toMatchObject({
      goal: '2026-09-16',
      deadline: '2026-09-17',
      responsible: ['Måns'],
      done: true,
      doneDate: '2026-09-21',
      source: { tab: 'Chassis', row: 5 },
    })
    expect(results.Chassis.milestones.filter((m) => m.responsible.length > 0).length).toBeGreaterThan(20)
  })

  it('treats an empty Done? as not done', () => {
    expect(find('Chassis', 'Frame welding started')).toMatchObject({ done: false, source: { row: 33 } })
  })

  it('keeps doneDate undefined when Done? is TRUE but Done date is empty', () => {
    const m = find('Chassis', 'Frame and packaging mockup')
    expect(m.done).toBe(true)
    expect(m.doneDate).toBeUndefined()
  })

  it('warns on the titleless row with only a responsible', () => {
    expect(hasWarningAt('Chassis', 12)).toBe(true)
  })
})

describe('Electronics fixture', () => {
  it('splits multiple responsible people', () => {
    expect(find('Electronics', 'Finalize Pinout Document')).toMatchObject({
      goal: '2026-09-20',
      deadline: '2026-09-27',
      responsible: ['Daniel', 'Sixten'],
      done: true,
      doneDate: '2026-09-30',
      source: { tab: 'Electronics', row: 13 },
    })
  })

  it('drops the time from a Done date with a time', () => {
    expect(find('Electronics', 'All V0.1 PCBs finished')).toMatchObject({
      doneDate: '2026-11-30',
      comment: 'Fusebox was not finished',
      source: { row: 109 },
    })
  })

  it('warns on the titleless row that only has a comment', () => {
    expect(hasWarningAt('Electronics', 119)).toBe(true)
  })

  it('skips the FALSE-only spacer at row 6 without a warning', () => {
    expect(hasWarningAt('Electronics', 6)).toBe(false)
  })
})

describe('Organisation fixture', () => {
  it('reads the table at column K and takes the team from the filename', () => {
    expect(find('Organisation', 'Conceptual design finished')).toMatchObject({
      team: 'Organisation',
      goal: '2026-09-06',
      deadline: '2026-09-12',
      responsible: ['Mgmt'],
      done: true,
      source: { tab: 'Organisation', row: 3 },
    })
  })

  it('does not leak calendar-grid text into milestones', () => {
    const calendar = /^(week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|august|september|\d+)$/i
    for (const m of results.Organisation.milestones) {
      expect(m.title).not.toMatch(calendar)
      expect(m.title).not.toContain('\n')
      expect(m.title).not.toBe('First WS')
    }
  })

  it('keeps the "3w" row with valid goal/deadline, undefined doneDate, and warns', () => {
    const m = find('Organisation', 'First metal cut (reused parts)')
    expect(m).toMatchObject({ goal: '2026-11-27', deadline: '2026-12-04', source: { row: 9 } })
    expect(m.doneDate).toBeUndefined()
    expect(hasWarningAt('Organisation', 9)).toBe(true)
  })

  it('has its last milestone on spreadsheet row 31', () => {
    expect(find('Organisation', 'Roll-out done').source.row).toBe(31)
  })
})
