import { describe, expect, it } from 'vitest'
import { parseTabs, tabNameFromFilename } from './parseTabs'

const HEADER = 'Milestone,Goal (dd/mm/yy),Deadline (dd/mm/yy),Responsible,Done?,Done date,Days left,Comment'

function tab(team: string, rows: string[]): string {
  return [`${team},,,,,,,`, HEADER, ...rows].join('\n')
}

describe('tabNameFromFilename', () => {
  it.each([
    ['Milestones ER27 - Aero.csv', 'Aero'],
    ['Milestone ER27 - HR.csv', 'HR'],
    ['Milestones ER27 - Vehicle Dynamics.csv', 'Vehicle Dynamics'],
    ['test_milestones/Milestones ER27 - Organisation.csv', 'Organisation'],
    ['/abs/path/to/Milestones ER27 - Internal Systems.csv', 'Internal Systems'],
    ['Chassis.csv', 'Chassis'],
    ['Milestones ER27 - Deadline sorting.csv', 'Deadline sorting'],
  ])('%s -> %s', (filename, expected) => {
    expect(tabNameFromFilename(filename)).toBe(expected)
  })
})

describe('parseTabs', () => {
  const aero = { name: 'Milestones ER27 - Aero.csv', text: tab('Aero', ['Aero kickoff,26/09/2026,,,FALSE,,,']) }
  const chassis = {
    name: 'Milestones ER27 - Chassis.csv',
    text: tab('Chassis', ['Chassis Kickoff,22/09/2026,,,FALSE,,,', ',01/10/2026,,,FALSE,,,']),
  }
  const deadlineSorting = {
    name: 'Milestones ER27 - Deadline sorting.csv',
    text: tab('Old', ['ER25 thing,01/10/2024,,,FALSE,,,']),
  }

  it('combines milestones and warnings from every file, with tab names from filenames', () => {
    const result = parseTabs([aero, chassis])
    expect(result.milestones.map((m) => [m.team, m.title, m.source.tab])).toEqual([
      ['Aero', 'Aero kickoff', 'Aero'],
      ['Chassis', 'Chassis Kickoff', 'Chassis'],
    ])
    expect(result.warnings).toHaveLength(1)
    expect(result.warnings[0]).toMatchObject({ tab: 'Chassis', row: 4 })
  })

  it('uses the filename as team when A1 is empty', () => {
    const org = {
      name: 'Milestones ER27 - Organisation.csv',
      text: [',,,,,,,', HEADER, 'Recruitment done,07/09/2026,,,TRUE,,,'].join('\n'),
    }
    expect(parseTabs([org]).milestones[0].team).toBe('Organisation')
  })

  it('skips the "Deadline sorting" tab by default', () => {
    const result = parseTabs([aero, deadlineSorting])
    expect(result.milestones.map((m) => m.title)).toEqual(['Aero kickoff'])
  })

  it('includes the "Deadline sorting" tab when includeIgnored is set', () => {
    const result = parseTabs([aero, deadlineSorting], { includeIgnored: true })
    expect(result.milestones.map((m) => m.title)).toEqual(['Aero kickoff', 'ER25 thing'])
  })

  it('returns an empty result for no files', () => {
    expect(parseTabs([])).toEqual({ milestones: [], warnings: [] })
  })
})
