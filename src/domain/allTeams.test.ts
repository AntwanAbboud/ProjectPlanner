// @vitest-environment node
/// <reference types="node" />
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, it, expect } from 'vitest'
import { mergeShared } from './allTeams'
import { parseTab } from '../import/parseTab'
import { tabNameFromFilename } from '../import/parseTabs'
import type { Milestone } from './types'

function ms(team: string, title: string, goal?: string, deadline?: string, done = false): Milestone {
  return {
    key: `${team}:${title}`.toLowerCase(),
    team,
    title,
    goal,
    deadline,
    responsible: [],
    done,
    dependsOn: [],
    source: { tab: team, row: 3 },
  }
}

describe('mergeShared', () => {
  it('merges the same title + goal + deadline across two teams', () => {
    const a = ms('Aero', 'Design freeze', '2026-10-01', '2026-10-10')
    const b = ms('Chassis', 'Design freeze', '2026-10-01', '2026-10-10')
    const { shared, rest } = mergeShared([a, b])
    expect(rest).toEqual([])
    expect(shared).toHaveLength(1)
    expect(shared[0]).toMatchObject({
      title: 'Design freeze',
      goal: '2026-10-01',
      deadline: '2026-10-10',
      teams: ['Aero', 'Chassis'],
      milestones: [a, b],
      done: false,
    })
    expect(shared[0].key).toBeTruthy()
  })

  it('does not merge when goal or deadline differ', () => {
    const ms1 = [ms('Aero', 'X', '2026-10-01', '2026-10-10'), ms('HR', 'X', '2026-10-02', '2026-10-10')]
    expect(mergeShared(ms1).shared).toEqual([])
    expect(mergeShared(ms1).rest).toEqual(ms1)
    const ms2 = [ms('Aero', 'X', '2026-10-01', '2026-10-10'), ms('HR', 'X', '2026-10-01', '2026-10-11')]
    expect(mergeShared(ms2).shared).toEqual([])
  })

  it('ignores case and extra whitespace in the title', () => {
    const { shared } = mergeShared([
      ms('Aero', 'Design  Freeze', '2026-10-01', '2026-10-10'),
      ms('HR', '  design freeze ', '2026-10-01', '2026-10-10'),
    ])
    expect(shared).toHaveLength(1)
    expect(shared[0].teams).toEqual(['Aero', 'HR'])
  })

  it('does not merge a title duplicated within one team', () => {
    const input = [ms('Aero', 'X', '2026-10-01', '2026-10-10'), ms('Aero', 'X ', '2026-10-01', '2026-10-10')]
    const { shared, rest } = mergeShared(input)
    expect(shared).toEqual([])
    expect(rest).toEqual(input)
  })

  it('is done only when all merged milestones are done', () => {
    const d = (a: boolean, b: boolean) =>
      mergeShared([ms('Aero', 'X', '2026-10-01', '2026-10-10', a), ms('HR', 'X', '2026-10-01', '2026-10-10', b)])
        .shared[0].done
    expect(d(true, true)).toBe(true)
    expect(d(true, false)).toBe(false)
    expect(d(false, false)).toBe(false)
  })

  it('keeps unmerged milestones in rest and the order stable (first-seen)', () => {
    const solo1 = ms('Aero', 'Solo 1', '2026-10-01')
    const s1a = ms('Aero', 'Beta', '2026-10-05', '2026-10-06')
    const s2a = ms('Aero', 'Alpha', '2026-10-05', '2026-10-06')
    const solo2 = ms('HR', 'Solo 2', '2026-10-02')
    const s2b = ms('HR', 'Alpha', '2026-10-05', '2026-10-06')
    const s1b = ms('HR', 'Beta', '2026-10-05', '2026-10-06')
    const { shared, rest } = mergeShared([solo1, s1a, s2a, solo2, s2b, s1b])
    expect(rest).toEqual([solo1, solo2])
    expect(shared.map((s) => s.title)).toEqual(['Beta', 'Alpha'])
    expect(new Set(shared.map((s) => s.key)).size).toBe(2)
  })

  it('merges three teams into one shared milestone', () => {
    const { shared } = mergeShared([
      ms('Aero', 'X', '2026-10-01'),
      ms('HR', 'X', '2026-10-01'),
      ms('BAM', 'X', '2026-10-01'),
    ])
    expect(shared).toHaveLength(1)
    expect(shared[0].teams).toEqual(['Aero', 'HR', 'BAM'])
    expect(shared[0].deadline).toBeUndefined()
  })

  it('does not special-case the Organisation team', () => {
    const { shared } = mergeShared([
      ms('Organisation', 'Kickoff', '2026-10-01', '2026-10-02'),
      ms('Aero', 'Kickoff', '2026-10-01', '2026-10-02'),
    ])
    expect(shared[0].teams).toEqual(['Organisation', 'Aero'])
  })

  it('returns empty results for no input', () => {
    expect(mergeShared([])).toEqual({ shared: [], rest: [] })
  })
})

describe('mergeShared on real fixtures', () => {
  const DIR = fileURLToPath(new URL('../../test_milestones/', import.meta.url))
  const all = readdirSync(DIR)
    .filter((f) => f.endsWith('.csv'))
    .flatMap((f) => parseTab(readFileSync(DIR + f, 'utf8'), tabNameFromFilename(f)).milestones)

  it('is deterministic, partitions the input and only merges multi-team items', () => {
    expect(all.length).toBeGreaterThan(0)
    const r1 = mergeShared(all)
    const r2 = mergeShared(all)
    expect(r2).toEqual(r1)
    const merged = r1.shared.flatMap((s) => s.milestones)
    expect(merged.length + r1.rest.length).toBe(all.length)
    expect(new Set([...merged, ...r1.rest]).size).toBe(all.length)
    for (const s of r1.shared) {
      expect(new Set(s.teams).size).toBeGreaterThanOrEqual(2)
      expect(s.milestones.length).toBeGreaterThanOrEqual(2)
    }
  })
})
