import { describe, it, expect, vi } from 'vitest'
import { allFailed, fetchSheet, sameContent, type SheetData, type Sources } from './sheetData'

const HEADER = 'Milestone,Goal (dd/mm/yy),Deadline (dd/mm/yy),Responsible,Done?,Done date,Days left,Comment'
const csv = (team: string, rows: string[]) => [`${team},,,,,,,`, HEADER, ...rows].join('\n')

const AERO = csv('Aero', ['Aero kickoff,26/09/2026,30/09/2026,Daniel,FALSE,,,', 'Wing concept,1/10/2026,15/10/2026,Sixten,FALSE,,,'])
const CHASSIS = csv('Chassis', ['Chassis kickoff,22/09/2026,,,TRUE,23/09/2026,,'])

const ok = (text: string) => new Response(text, { status: 200 })

function fakeFetch(routes: Record<string, () => Response | Promise<Response>>) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const handler = routes[String(input)]
    if (!handler) return new Response('not found', { status: 404 })
    return handler()
  }) as unknown as typeof fetch
}

const NOW = new Date('2026-12-04T10:00:00.000Z')
const now = () => NOW

const sources: Sources = { tabs: { Aero: 'https://x/aero', Chassis: 'https://x/chassis' } }

describe('fetchSheet', () => {
  it('fetches every tab, merges milestones with team names and uses the injected clock', async () => {
    const f = fakeFetch({ 'https://x/aero': () => ok(AERO), 'https://x/chassis': () => ok(CHASSIS) })
    const data = await fetchSheet(sources, f, now)
    expect(data.fetchedAt).toBe(NOW.toISOString())
    expect(data.warnings).toEqual([])
    expect(data.milestones.map((m) => [m.team, m.title])).toEqual([
      ['Aero', 'Aero kickoff'],
      ['Aero', 'Wing concept'],
      ['Chassis', 'Chassis kickoff'],
    ])
    expect(data.milestones[0].goal).toBe('2026-09-26')
  })

  it('turns a non-2xx response into a warning for that tab; other tabs still parse', async () => {
    const f = fakeFetch({ 'https://x/aero': () => ok(AERO), 'https://x/chassis': () => new Response('nope', { status: 500 }) })
    const data = await fetchSheet(sources, f, now)
    expect(data.milestones.map((m) => m.team)).toEqual(['Aero', 'Aero'])
    expect(data.warnings).toHaveLength(1)
    expect(data.warnings[0].tab).toBe('Chassis')
    expect(data.warnings[0].row).toBe(0)
    expect(data.warnings[0].message.startsWith('Could not fetch')).toBe(true)
  })

  it('turns a thrown fetch into a warning and never throws', async () => {
    const f = fakeFetch({
      'https://x/aero': () => {
        throw new TypeError('Failed to fetch')
      },
      'https://x/chassis': () => ok(CHASSIS),
    })
    const data = await fetchSheet(sources, f, now)
    expect(data.milestones.map((m) => m.team)).toEqual(['Chassis'])
    expect(data.warnings).toHaveLength(1)
    expect(data.warnings[0].tab).toBe('Aero')
    expect(data.warnings[0].message.startsWith('Could not fetch')).toBe(true)
  })

  it('returns an empty result for empty sources', async () => {
    const f = fakeFetch({})
    const data = await fetchSheet({ tabs: {} }, f, now)
    expect(data).toEqual({ fetchedAt: NOW.toISOString(), milestones: [], warnings: [] })
    expect(f).not.toHaveBeenCalled()
  })

  it('skips the "Deadline sorting" tab', async () => {
    const f = fakeFetch({ 'https://x/old': () => ok(csv('Deadline sorting', ['Old thing,1/1/2025,2/1/2025,,FALSE,,,'])) })
    const data = await fetchSheet({ tabs: { 'Deadline sorting': 'https://x/old' } }, f, now)
    expect(data.milestones).toEqual([])
    expect(data.warnings).toEqual([])
  })
})

describe('sameContent', () => {
  const base = (): SheetData => ({ fetchedAt: '2026-12-01T00:00:00.000Z', milestones: [], warnings: [] })
  it('ignores fetchedAt', async () => {
    const f = fakeFetch({ 'https://x/aero': () => ok(AERO) })
    const s: Sources = { tabs: { Aero: 'https://x/aero' } }
    const a = await fetchSheet(s, f, () => new Date('2026-12-01T00:00:00Z'))
    const b = await fetchSheet(s, f, () => new Date('2026-12-02T00:00:00Z'))
    expect(a.fetchedAt).not.toBe(b.fetchedAt)
    expect(sameContent(a, b)).toBe(true)
  })
  it('differs when milestones differ', async () => {
    const s: Sources = { tabs: { Aero: 'https://x/aero' } }
    const a = await fetchSheet(s, fakeFetch({ 'https://x/aero': () => ok(AERO) }), now)
    const b = await fetchSheet(s, fakeFetch({ 'https://x/aero': () => ok(csv('Aero', ['Aero kickoff,27/09/2026,30/09/2026,Daniel,FALSE,,,'])) }), now)
    expect(sameContent(a, b)).toBe(false)
  })
  it('differs when warnings differ', () => {
    const a = base()
    const b = { ...base(), warnings: [{ tab: 'Aero', row: 0, message: 'Could not fetch Aero' }] }
    expect(sameContent(a, b)).toBe(false)
  })
})

describe('allFailed', () => {
  const fail = (tab: string) => ({ tab, row: 0, message: `Could not fetch ${tab}` })
  it('is true when every tab failed', () => {
    expect(allFailed(sources, { fetchedAt: '', milestones: [], warnings: [fail('Aero'), fail('Chassis')] })).toBe(true)
  })
  it('is false when only some tabs failed', () => {
    expect(allFailed(sources, { fetchedAt: '', milestones: [], warnings: [fail('Aero')] })).toBe(false)
  })
  it('is false for empty sources', () => {
    expect(allFailed({ tabs: {} }, { fetchedAt: '', milestones: [], warnings: [] })).toBe(false)
  })
  it('ignores non-fetch warnings', () => {
    const w = { tab: 'Aero', row: 3, message: 'Bad date' }
    expect(allFailed({ tabs: { Aero: 'u' } }, { fetchedAt: '', milestones: [], warnings: [w] })).toBe(false)
  })
})
