import { describe, it, expect } from 'vitest'
import { teamColor } from './teamColors'

const TEAMS = [
  'Organisation',
  'Aero',
  'Chassis',
  'Driverless',
  'Electronics',
  'Packaging',
  'HR',
  'BAM',
  'Logistics',
  'Internal Systems',
  'Production',
  'Vehicle Dynamics',
]
const HEX = /^#[0-9a-fA-F]{6}$/

describe('teamColor', () => {
  it('gives the 12 known teams 12 distinct #rrggbb colours', () => {
    const colors = TEAMS.map(teamColor)
    for (const c of colors) expect(c).toMatch(HEX)
    expect(new Set(colors.map((c) => c.toLowerCase())).size).toBe(12)
  })

  it('is stable on repeat', () => {
    for (const t of TEAMS) expect(teamColor(t)).toBe(teamColor(t))
  })

  it('gives unknown teams a deterministic valid colour', () => {
    const c = teamColor('Marketing')
    expect(c).toMatch(HEX)
    expect(teamColor('Marketing')).toBe(c)
    expect(teamColor('Some other unknown team')).toMatch(HEX)
  })
})
