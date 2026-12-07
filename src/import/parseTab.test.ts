import { describe, expect, it } from 'vitest'
import type { ImportResult, Milestone } from '../domain/types'
import { parseTab } from './parseTab'

const HEADER = 'Milestone,Goal (dd/mm/yy),Deadline (dd/mm/yy),Responsible,Done?,Done date,Days left,Comment'

/** Builds a team tab: A1 = team, row 2 = header, data from row 3. */
function tab(rows: string[], { team = 'Aero', header = HEADER } = {}): string {
  return [`${team},,,,,,,`, header, ...rows].join('\n')
}

function only(result: ImportResult): Milestone {
  expect(result.milestones).toHaveLength(1)
  return result.milestones[0]
}

describe('parseTab – basic mapping', () => {
  it('maps a full row to the canonical Milestone', () => {
    const result = parseTab(
      tab(['SL WS intro done,31/08/2026,07/09/2026,Rasmus,TRUE,07/09/2026,0,Went well']),
      'Aero',
    )
    expect(result.warnings).toEqual([])
    expect(only(result)).toEqual({
      key: 'aero:sl ws intro done',
      team: 'Aero',
      title: 'SL WS intro done',
      goal: '2026-08-31',
      deadline: '2026-09-07',
      responsible: ['Rasmus'],
      done: true,
      doneDate: '2026-09-07',
      comment: 'Went well',
      dependsOn: [],
      source: { tab: 'Aero', row: 3 },
    })
  })

  it('takes the team from trimmed A1', () => {
    const m = only(parseTab(tab(['X,01/10/2026,,,FALSE,,,'], { team: '  Chassis ' }), 'SomeTab'))
    expect(m.team).toBe('Chassis')
    expect(m.source.tab).toBe('SomeTab')
  })

  it('falls back to tabName when A1 is empty', () => {
    const csv = [',,,,,,,', HEADER, 'X,01/10/2026,,,FALSE,,,'].join('\n')
    expect(only(parseTab(csv, 'Organisation')).team).toBe('Organisation')
  })

  it('handles a UTF-8 BOM before A1', () => {
    const m = only(parseTab('﻿' + tab(['X,01/10/2026,,,FALSE,,,']), 'Aero'))
    expect(m.team).toBe('Aero')
  })

  it('uses the 1-based spreadsheet row, counting a quoted multi-line cell as one row', () => {
    const result = parseTab(
      tab(['First,01/10/2026,,,FALSE,,,"line one\nline two"', 'Second,02/10/2026,,,FALSE,,,']),
      'Aero',
    )
    expect(result.milestones.map((m) => [m.title, m.source.row])).toEqual([
      ['First', 3],
      ['Second', 4],
    ])
    expect(result.milestones[0].comment).toBe('line one\nline two')
  })
})

describe('parseTab – header detection', () => {
  it('finds the header at any row/column and ignores columns left of it', () => {
    const csv = [
      ',,,,,,,,,,',
      'Week,Responsible,,  milestone ,Goal (dd/mm/yy),Deadline (dd/mm/yy),Responsible,Done?',
      '34,Calendar,,Kickoff,06/09/2026,12/09/2026,Mgmt,TRUE',
      '35,Calendar,,,,,,FALSE',
    ].join('\n')
    const result = parseTab(csv, 'Organisation')
    expect(result.warnings).toEqual([])
    const m = only(result)
    expect(m).toMatchObject({
      title: 'Kickoff',
      goal: '2026-09-06',
      deadline: '2026-09-12',
      responsible: ['Mgmt'],
      done: true,
      source: { tab: 'Organisation', row: 3 },
    })
  })

  it('maps "Responsible?" (Chassis spelling) to responsible', () => {
    const header = HEADER.replace('Responsible', 'Responsible?')
    const m = only(parseTab(tab(['X,01/10/2026,,Måns,FALSE,,,'], { header }), 'Chassis'))
    expect(m.responsible).toEqual(['Måns'])
  })

  it('ignores empty-header and unknown columns (e.g. trailing "a", "Week")', () => {
    const header = HEADER + ',Week,'
    const result = parseTab(tab(['X,01/10/2026,,,FALSE,,,,42,a', ',,,,FALSE,,,,,a'], { header }), 'Aero')
    expect(result.warnings).toEqual([])
    const m = only(result)
    expect(m.comment || undefined).toBeUndefined()
  })

  it('returns an empty result with exactly one warning when there is no header', () => {
    let result: ImportResult | undefined
    expect(() => {
      result = parseTab('Aero,,\nfoo,bar,baz\n1,2,3', 'Aero')
    }).not.toThrow()
    expect(result?.milestones).toEqual([])
    expect(result?.warnings).toHaveLength(1)
    expect(result?.warnings[0].tab).toBe('Aero')
  })

  it('does not throw on empty input', () => {
    const result = parseTab('', 'Aero')
    expect(result.milestones).toEqual([])
    expect(result.warnings).toHaveLength(1)
  })
})

describe('parseTab – dates', () => {
  it.each([
    ['30/09/2026', '2026-09-30'],
    ['30/9/2026', '2026-09-30'],
    ['3/9/2026', '2026-09-03'],
    ['03/09/2026', '2026-09-03'],
    ['1/12/2027', '2027-12-01'],
    ['30/11/2026 12:21:32', '2026-11-30'],
    ['07/09/26', '2026-09-07'],
    ['7/9/26', '2026-09-07'],
    ['1/12/27 08:30', '2027-12-01'],
  ])('parses %s as %s', (input, expected) => {
    const result = parseTab(tab([`X,${input},${input},,TRUE,${input},,`]), 'Aero')
    expect(result.warnings).toEqual([])
    const m = only(result)
    expect(m.goal).toBe(expected)
    expect(m.deadline).toBe(expected)
    expect(m.doneDate).toBe(expected)
  })

  it.each(['tbd', '3w', '31/02/2026', '2026-09-30x'])(
    'warns on unparseable goal %s and leaves it undefined',
    (input) => {
      const result = parseTab(tab([`X,${input},07/09/2026,,FALSE,,,`]), 'Aero')
      const m = only(result)
      expect(m.goal).toBeUndefined()
      expect(m.deadline).toBe('2026-09-07')
      expect(result.warnings).toHaveLength(1)
      expect(result.warnings[0]).toMatchObject({ tab: 'Aero', row: 3 })
    },
  )

  it.each(['01/05/1026', '1/1/0026', '01/05/2126', '5/5/1999', '31/12/2025', '1/1/2028', '1/1/28'])('ignores the out-of-scope year in %s with a warning', (input) => {
    const result = parseTab(tab([`X,05/10/2026,${input},,FALSE,,,`]), 'Aero')
    const m = only(result)
    expect(m.goal).toBe('2026-10-05')
    expect(m.deadline).toBeUndefined()
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0].message).toMatch(/2026–2027/)
  })

  it.each([['1/1/2026', '2026-01-01'], ['31/12/2027', '2027-12-31']])('keeps the in-scope boundary date %s', (input, iso) => {
    const result = parseTab(tab([`X,${input},,,FALSE,,,`]), 'Aero')
    expect(result.warnings).toEqual([])
    expect(only(result).goal).toBe(iso)
  })

  it.each(['-', '–', 'n/a', 'N/A'])('treats the placeholder %s as an empty date without a warning', (input) => {
    const result = parseTab(tab([`X,${input},${input},,FALSE,,,`]), 'Aero')
    expect(result.warnings).toEqual([])
    expect(only(result).goal).toBeUndefined()
    expect(only(result).deadline).toBeUndefined()
  })

  it('leaves empty date cells undefined without a warning', () => {
    const result = parseTab(tab(['X,,,,FALSE,,,']), 'Aero')
    expect(result.warnings).toEqual([])
    const m = only(result)
    expect(m.goal).toBeUndefined()
    expect(m.deadline).toBeUndefined()
    expect(m.doneDate).toBeUndefined()
  })
})

describe('parseTab – row skipping', () => {
  it('silently skips blank and FALSE-only spacer rows', () => {
    const result = parseTab(
      tab([',,,,FALSE,,,', ',,,,,,,', 'Real,01/10/2026,,,FALSE,,,', ',,,,FALSE,,,']),
      'Aero',
    )
    expect(result.warnings).toEqual([])
    expect(only(result).source.row).toBe(5)
  })

  it('skips a titleless row with dates and warns with its row', () => {
    const result = parseTab(tab(['Real,01/10/2026,,,FALSE,,,', ',29/11/2026,30/11/2026,Rasmus,FALSE,,0,']), 'Aero')
    expect(result.milestones.map((m) => m.title)).toEqual(['Real'])
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatchObject({ tab: 'Aero', row: 4 })
  })

  it('skips a titleless row with only a comment and warns', () => {
    const result = parseTab(tab([',,,,FALSE,,,Boards need to arrive after exams.']), 'Electronics')
    expect(result.milestones).toEqual([])
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatchObject({ tab: 'Electronics', row: 3 })
  })
})

describe('parseTab – fields', () => {
  it.each([
    ['Rasmus', ['Rasmus']],
    ['"Daniel, Sixten"', ['Daniel', 'Sixten']],
    ['"TR,  ADSL , ,Rasmus,"', ['TR', 'ADSL', 'Rasmus']],
    ['', []],
  ])('splits responsible %s', (cell, expected) => {
    expect(only(parseTab(tab([`X,01/10/2026,,${cell},FALSE,,,`]), 'Aero')).responsible).toEqual(expected)
  })

  it.each([
    ['TRUE', true],
    ['true', true],
    ['True', true],
    ['FALSE', false],
    ['', false],
    ['yes', false],
  ])('maps Done? %j to %s', (cell, expected) => {
    expect(only(parseTab(tab([`X,01/10/2026,,,${cell},,,`]), 'Aero')).done).toBe(expected)
  })

  it('keeps an empty Done date undefined when Done? is TRUE', () => {
    const m = only(parseTab(tab(['X,01/10/2026,,,TRUE,,,']), 'Aero'))
    expect(m.done).toBe(true)
    expect(m.doneDate).toBeUndefined()
  })
})

describe('parseTab – optional columns', () => {
  const headerRight = `${HEADER},ID,Depends on,Relevance,Original goal`

  it('ignores an ID column left of the Milestone column', () => {
    const header = `ID,${HEADER}`
    const m = only(parseTab(tab(['EL-1,X,01/10/2026,,,FALSE,,,'], { header, team: 'Electronics' }), 'Electronics'))
    expect(m.key).toBe('electronics:x')
  })

  it('uses the ID column as key', () => {
    const m = only(parseTab(tab(['X,01/10/2026,,,FALSE,,,,EL-12,,,'], { header: headerRight }), 'Electronics'))
    expect(m.key).toBe('EL-12')
  })

  it('falls back to team:title, lowercased with whitespace collapsed', () => {
    const m = only(parseTab(tab(['Frame   Welding  Started,01/10/2026,,,FALSE,,,,,,,'], { header: headerRight, team: 'Chassis' }), 'Chassis'))
    expect(m.key).toBe('chassis:frame welding started')
  })

  it('parses Depends on as trimmed IDs', () => {
    const m = only(parseTab(tab(['X,01/10/2026,,,FALSE,,,,EL-12,"EL-3, CH-7 ,",,'], { header: headerRight }), 'Electronics'))
    expect(m.dependsOn).toEqual(['EL-3', 'CH-7'])
  })

  it('defaults dependsOn to [] when the column is absent', () => {
    expect(only(parseTab(tab(['X,01/10/2026,,,FALSE,,,']), 'Aero')).dependsOn).toEqual([])
  })

  it.each(['Team', 'Cross-team', 'Car-critical'] as const)('accepts relevance %s', (relevance) => {
    const result = parseTab(tab([`X,01/10/2026,,,FALSE,,,,,,${relevance},`], { header: headerRight }), 'Aero')
    expect(result.warnings).toEqual([])
    expect(only(result).relevance).toBe(relevance)
  })

  it('warns on an unknown relevance and leaves it undefined', () => {
    const result = parseTab(tab(['X,01/10/2026,,,FALSE,,,,,,Super important,'], { header: headerRight }), 'Aero')
    expect(only(result).relevance).toBeUndefined()
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatchObject({ tab: 'Aero', row: 3 })
  })

  it('parses Original goal as a date', () => {
    const m = only(parseTab(tab(['X,01/10/2026,,,FALSE,,,,,,,3/9/2026'], { header: headerRight }), 'Aero'))
    expect(m.originalGoal).toBe('2026-09-03')
  })
})
