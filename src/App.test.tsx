// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from './App'
import type { Milestone } from './domain/types'
import type { SheetData } from './import/sheetData'
import { packSnapshot } from './import/snapshots'

const HEADER = 'Milestone,Goal (dd/mm/yy),Deadline (dd/mm/yy),Responsible,Done?,Done date,Days left,Comment'
const HINT = /No data yet/

const BASE = import.meta.env.BASE_URL
const LATEST = `${BASE}data/latest.json`
const SOURCES = `${BASE}sources.json`

type Handler = () => Response | Promise<Response>
let routes: Record<string, Handler>
let fetchMock: ReturnType<typeof vi.fn>

function stubFetch(r: Record<string, Handler>) {
  routes = r
  fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const handler = routes[String(input)]
    return handler ? handler() : new Response('not found', { status: 404 })
  })
  vi.stubGlobal('fetch', fetchMock)
}

const json = (v: unknown): Handler => () => new Response(JSON.stringify(v), { status: 200 })

function ms(team: string, title: string, goal: string, deadline: string): Milestone {
  return {
    key: `${team}:${title}`.toLowerCase(),
    team,
    title,
    goal,
    deadline,
    responsible: [],
    done: false,
    dependsOn: [],
    source: { tab: team, row: 3 },
  }
}

const LATEST_DATA: SheetData = {
  fetchedAt: '2026-12-01T06:00:00.000Z',
  milestones: [ms('Aero', 'Stored milestone', '2026-09-26', '2026-09-30')],
  warnings: [],
}

const AERO_CSV = [`Aero,,,,,,,`, HEADER, 'Live milestone,1/10/2026,15/10/2026,Sixten,FALSE,,,'].join('\n')

beforeEach(() => {
  stubFetch({}) // default: latest.json and sources.json both 404
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function csvFile(team: string, rows: string[]): File {
  const csv = [`${team},,,,,,,`, HEADER, ...rows].join('\n')
  return new File([csv], `Milestones ER27 - ${team}.csv`, { type: 'text/csv' })
}

/** Names of the pressed toggle buttons inside a labelled filter group. */
const pressedIn = (group: string) =>
  within(screen.getByLabelText(group)).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)

describe('App', () => {
  it('renders the "Milestone Planner" heading', () => {
    render(<App />)
    const heading = screen.getByRole('heading', { name: 'Milestone Planner' })
    expect(heading).toBeTruthy()
  })

  it('shows the "No data yet" hint before any import', async () => {
    render(<App />)
    expect(await screen.findByText(HINT)).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Import summary' })).toBeNull()
  })

  it('has a multi-file CSV input labelled "Import CSV files"', () => {
    render(<App />)
    const input = screen.getByLabelText('Import CSV files') as HTMLInputElement
    expect(input.type).toBe('file')
    expect(input.multiple).toBe(true)
    expect(input.accept).toBe('.csv')
  })

  it('imports uploaded CSVs and shows the summary per team', async () => {
    render(<App />)
    const aero = csvFile('Aero', [
      'Aero kickoff,26/09/2026,30/09/2026,Daniel,FALSE,,,',
      'Wing concept,1/10/2026,15/10/2026,"Daniel, Sixten",FALSE,,,',
      ',,,,FALSE,,,',
    ])
    const chassis = csvFile('Chassis', ['Chassis kickoff,22/09/2026,,,TRUE,23/09/2026,,'])
    fireEvent.change(screen.getByLabelText('Import CSV files'), { target: { files: [aero, chassis] } })

    expect(await screen.findByRole('heading', { name: 'Import summary' })).toBeTruthy()
    const rows = within(screen.getByRole('table'))
      .getAllByRole('row')
      .map((r) => Array.from(r.querySelectorAll('td, th')).map((c) => c.textContent?.trim() ?? ''))
      .filter((cells) => /^\d+$/.test(cells[1] ?? ''))
      .map((cells) => cells.slice(0, 2))
    expect(rows).toEqual([
      ['Aero', '2'],
      ['Chassis', '1'],
      ['Total', '3'],
    ])
    expect(screen.queryByText(HINT)).toBeNull()
    expect(screen.queryByRole('heading', { name: /Warnings/ })).toBeNull()
  })

  it('shows timeline items after upload; clicking one opens the detail panel, Close hides it', async () => {
    render(<App />)
    const aero = csvFile('Aero', [
      'Aero kickoff,26/09/2026,30/09/2026,Daniel,FALSE,,,',
      'Wing concept,1/10/2026,15/10/2026,"Daniel, Sixten",FALSE,,,',
    ])
    fireEvent.change(screen.getByLabelText('Import CSV files'), { target: { files: [aero] } })

    const kickoff = await screen.findByRole('button', { name: /Aero kickoff/ })
    expect(screen.getByRole('button', { name: /Wing concept/ })).toBeTruthy()
    expect(screen.queryByRole('complementary')).toBeNull()

    fireEvent.click(kickoff)
    const panel = screen.getByRole('complementary')
    expect(within(panel).getByRole('heading', { level: 2, name: /Aero kickoff/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Aero kickoff/ }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('clicking the selected timeline item again closes the detail panel', async () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('Import CSV files'), {
      target: { files: [csvFile('Aero', ['Aero kickoff,26/09/2026,30/09/2026,Daniel,FALSE,,,'])] },
    })
    fireEvent.click(await screen.findByRole('button', { name: /Aero kickoff/ }))
    expect(screen.getByRole('complementary')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Aero kickoff/ }))
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  describe('sheet data', () => {
    it('requests latest.json with cache: no-store', async () => {
      stubFetch({ [LATEST]: json(LATEST_DATA) })
      render(<App />)
      await screen.findByText(/Data as of/)
      expect(fetchMock).toHaveBeenCalledWith(LATEST, expect.objectContaining({ cache: 'no-store' }))
    })

    it('loads latest.json on mount and shows "Data as of" plus the timeline', async () => {
      stubFetch({ [LATEST]: json(LATEST_DATA) })
      render(<App />)
      expect(await screen.findByText(new RegExp(`Data as of ${LATEST_DATA.fetchedAt}`))).toBeTruthy()
      expect(await screen.findByRole('button', { name: /Stored milestone/ })).toBeTruthy()
      expect(screen.queryByText(HINT)).toBeNull()
    })

    it('shows the "No data yet" hint when latest.json is missing (404)', async () => {
      stubFetch({ [SOURCES]: json({ tabs: {} }) })
      render(<App />)
      expect(await screen.findByText(HINT)).toBeTruthy()
      expect(screen.queryByText(/Data as of/)).toBeNull()
    })

    it('treats invalid JSON in latest.json as no data', async () => {
      stubFetch({ [LATEST]: () => new Response('<html>oops', { status: 200 }) })
      render(<App />)
      expect(await screen.findByText(HINT)).toBeTruthy()
    })

    it('does not render the Refresh button when sources.json has no tabs', async () => {
      stubFetch({ [LATEST]: json(LATEST_DATA), [SOURCES]: json({ tabs: {} }) })
      render(<App />)
      await screen.findByText(/Data as of/)
      expect(screen.queryByRole('button', { name: 'Refresh from sheet' })).toBeNull()
    })

    it('does not render the Refresh button when sources.json is missing', async () => {
      stubFetch({ [LATEST]: json(LATEST_DATA) })
      render(<App />)
      await screen.findByText(/Data as of/)
      expect(screen.queryByRole('button', { name: 'Refresh from sheet' })).toBeNull()
    })

    it('Refresh fetches each source live and replaces the data', async () => {
      stubFetch({
        [LATEST]: json(LATEST_DATA),
        [SOURCES]: json({ tabs: { Aero: 'https://x/aero' } }),
        'https://x/aero': () => new Response(AERO_CSV, { status: 200 }),
      })
      render(<App />)
      await screen.findByRole('button', { name: /Stored milestone/ })
      fireEvent.click(await screen.findByRole('button', { name: 'Refresh from sheet' }))

      expect(await screen.findByRole('button', { name: /Live milestone/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Stored milestone/ })).toBeNull()
      expect(screen.queryByRole('alert')).toBeNull()
      expect(fetchMock).toHaveBeenCalledWith('https://x/aero', expect.anything())
    })

    it('rapid Refresh clicks start one fetch at a time and disable the button meanwhile', async () => {
      let release!: () => void
      const gate = new Promise<void>((r) => (release = r))
      stubFetch({
        [LATEST]: json(LATEST_DATA),
        [SOURCES]: json({ tabs: { Aero: 'https://x/aero' } }),
        'https://x/aero': async () => {
          await gate
          return new Response(AERO_CSV, { status: 200 })
        },
      })
      render(<App />)
      await screen.findByRole('button', { name: /Stored milestone/ })
      const btn = await screen.findByRole('button', { name: 'Refresh from sheet' })
      for (let i = 0; i < 5; i++) fireEvent.click(btn)
      expect((await screen.findByRole('button', { name: 'Refreshing…' }) as HTMLButtonElement).disabled).toBe(true)
      release()
      expect(await screen.findByRole('button', { name: /Live milestone/ })).toBeTruthy()
      expect(fetchMock.mock.calls.filter(([u]) => u === 'https://x/aero')).toHaveLength(1)
      expect((screen.getByRole('button', { name: 'Refresh from sheet' }) as HTMLButtonElement).disabled).toBe(false)
    })

    it('Refresh failure shows an alert with an Actions link and keeps the old data', async () => {
      stubFetch({
        [LATEST]: json(LATEST_DATA),
        [SOURCES]: json({ tabs: { Aero: 'https://x/aero' } }),
        'https://x/aero': () => new Response('boom', { status: 500 }),
      })
      render(<App />)
      await screen.findByRole('button', { name: /Stored milestone/ })
      fireEvent.click(await screen.findByRole('button', { name: 'Refresh from sheet' }))

      const alert = await screen.findByRole('alert')
      const link = within(alert).getByRole('link') as HTMLAnchorElement
      expect(link.href).toMatch(/github\.com\/.+\/actions/)
      expect(screen.getByRole('button', { name: /Stored milestone/ })).toBeTruthy()
      expect(screen.getByText(new RegExp(`Data as of ${LATEST_DATA.fetchedAt}`))).toBeTruthy()
    })

    it('CSV upload replaces loaded data', async () => {
      stubFetch({ [LATEST]: json(LATEST_DATA) })
      render(<App />)
      await screen.findByRole('button', { name: /Stored milestone/ })
      fireEvent.change(screen.getByLabelText('Import CSV files'), {
        target: { files: [csvFile('Aero', ['Uploaded one,26/09/2026,30/09/2026,Daniel,FALSE,,,'])] },
      })
      await waitFor(() => expect(screen.getByRole('button', { name: /Uploaded one/ })).toBeTruthy())
      expect(screen.queryByRole('button', { name: /Stored milestone/ })).toBeNull()
    })
  })

  describe('filters and URL hash', () => {
    const FILTER_DATA: SheetData = {
      fetchedAt: '2026-12-01T06:00:00.000Z',
      milestones: [
        { ...ms('Aero', 'Wing concept', '2026-12-08', '2026-12-10'), responsible: ['Daniel'] },
        { ...ms('Aero', 'Brake duct', '2026-12-09', '2026-12-11'), responsible: ['Sixten'] },
        { ...ms('HR', 'Recruit drivers', '2026-12-08', '2026-12-12'), responsible: ['Daniel'] },
        { ...ms('Chassis', 'Frame jig', '2026-12-15', '2026-12-16'), responsible: ['Mgmt'] },
      ],
      warnings: [],
    }
    const tab = (name: string) =>
      screen.queryByRole('tab', { name }) ?? screen.getByRole('button', { name })

    beforeEach(() => {
      window.location.hash = ''
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 4)) // 2026-12-04, local midnight
      stubFetch({ [LATEST]: json(FILTER_DATA) })
    })
    afterEach(() => {
      vi.useRealTimers()
      window.location.hash = ''
    })

    it('applies filters from the hash on load', async () => {
      window.location.hash = '#team=Aero&who=Daniel'
      render(<App />)
      expect(await screen.findByRole('button', { name: /Wing concept/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Brake duct/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /Recruit drivers/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /Frame jig/ })).toBeNull()
    })

    it('shows the filter controls reflecting the hash', async () => {
      window.location.hash = '#team=Aero,HR&q=wing'
      render(<App />)
      await screen.findByText(/Data as of/)
      expect(pressedIn('Team')).toEqual(['Aero', 'HR'])
      expect((screen.getByLabelText('Search') as HTMLInputElement).value).toBe('wing')
    })

    it('changing a filter updates location.hash and the visible milestones', async () => {
      render(<App />)
      await screen.findByRole('button', { name: /Wing concept/ })
      fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'brake' } })
      await waitFor(() => expect(window.location.hash).toBe('#q=brake'))
      expect(screen.getByRole('button', { name: /Brake duct/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Wing concept/ })).toBeNull()
    })

    it('Clear resets the filters and the hash', async () => {
      window.location.hash = '#q=brake'
      render(<App />)
      await screen.findByRole('button', { name: /Brake duct/ })
      fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
      await waitFor(() => expect(['', '#']).toContain(window.location.hash))
      expect(screen.getByRole('button', { name: /Wing concept/ })).toBeTruthy()
    })

    it('reacts to hashchange (back/forward or pasted link)', async () => {
      render(<App />)
      await screen.findByRole('button', { name: /Wing concept/ })
      window.location.hash = '#team=Chassis'
      expect(await screen.findByRole('button', { name: /Frame jig/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Wing concept/ })).toBeNull()
      expect(pressedIn('Team')).toEqual(['Chassis'])
    })

    it('opens the Upcoming view from #view=upcoming, grouped by week', async () => {
      window.location.hash = '#view=upcoming'
      render(<App />)
      expect(await screen.findByText('Week of 2026-12-07')).toBeTruthy()
      expect(screen.getByText('Week of 2026-12-14')).toBeTruthy()
      expect(screen.getByRole('button', { name: /Frame jig/ })).toBeTruthy()
    })

    it('switching tabs updates the hash and keeps the filters', async () => {
      window.location.hash = '#team=Aero'
      render(<App />)
      await screen.findByRole('button', { name: /Wing concept/ })
      fireEvent.click(tab('Upcoming'))
      await waitFor(() => expect(window.location.hash).toBe('#view=upcoming&team=Aero'))
      expect(await screen.findByText('Week of 2026-12-07')).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Recruit drivers/ })).toBeNull()
      fireEvent.click(tab('Timeline'))
      await waitFor(() => expect(window.location.hash).toBe('#team=Aero'))
    })

    it('filters apply to Upcoming too', async () => {
      window.location.hash = '#view=upcoming&who=Daniel'
      render(<App />)
      expect(await screen.findByRole('button', { name: /Wing concept/ })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Recruit drivers/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Brake duct/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /Frame jig/ })).toBeNull()
    })

    it('a range preset in the hash is relative to today (2w = 2026-12-04..2026-12-18)', async () => {
      window.location.hash = '#range=2w'
      render(<App />)
      expect(await screen.findByRole('button', { name: /Frame jig/ })).toBeTruthy() // due 12-16
      window.location.hash = '#range=2w&q=nothing-matches'
      await waitFor(() => expect(screen.queryByRole('button', { name: /Frame jig/ })).toBeNull())
    })

    it('ignores a garbage hash and shows everything', async () => {
      window.location.hash = '#view=bogus&team=&range=x&%'
      render(<App />)
      expect(await screen.findByRole('button', { name: /Wing concept/ })).toBeTruthy()
      expect(screen.getByRole('button', { name: /Frame jig/ })).toBeTruthy()
    })
  })

  describe('conflicts view', () => {
    // Today 2026-12-04. Overdue: 'Late brake' (Aero). Goal after deadline: 'Odd dates' (HR).
    const CONFLICT_DATA: SheetData = {
      fetchedAt: '2026-12-01T06:00:00.000Z',
      milestones: [
        ms('Aero', 'Late brake', '2026-11-10', '2026-11-20'),
        ms('HR', 'Odd dates', '2026-12-20', '2026-12-10'),
        ms('Chassis', 'Fine one', '2026-12-08', '2026-12-10'),
      ],
      warnings: [],
    }
    const tab = (name: string | RegExp) =>
      screen.queryByRole('tab', { name }) ?? screen.getByRole('button', { name })

    beforeEach(() => {
      window.location.hash = ''
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 4))
      stubFetch({ [LATEST]: json(CONFLICT_DATA) })
    })
    afterEach(() => {
      vi.useRealTimers()
      window.location.hash = ''
    })

    it('the Conflicts tab shows the number of conflicts', async () => {
      render(<App />)
      await screen.findByRole('button', { name: /Fine one/ })
      expect(tab(/Conflicts/).textContent).toMatch(/Conflicts.*2/)
    })

    it('switching to Conflicts lists them and updates the hash', async () => {
      render(<App />)
      await screen.findByRole('button', { name: /Fine one/ })
      fireEvent.click(tab(/Conflicts/))
      await waitFor(() => expect(window.location.hash).toBe('#view=conflicts'))
      expect(await screen.findAllByRole('button', { name: /Show on timeline/ })).toHaveLength(2)
      expect(screen.getByText(/Late brake/)).toBeTruthy()
      expect(screen.getByText(/Odd dates/)).toBeTruthy()
      expect(screen.queryByText(/Fine one/)).toBeNull()
    })

    it('opens the Conflicts view from #view=conflicts', async () => {
      window.location.hash = '#view=conflicts'
      render(<App />)
      expect((await screen.findAllByRole('button', { name: /Show on timeline/ })).length).toBe(2)
    })

    it('only lists conflicts touching a filter-visible milestone', async () => {
      window.location.hash = '#view=conflicts&team=Aero'
      render(<App />)
      expect(await screen.findAllByRole('button', { name: /Show on timeline/ })).toHaveLength(1)
      expect(screen.getByText(/Late brake/)).toBeTruthy()
      expect(screen.queryByText(/Odd dates/)).toBeNull()
    })

    it('rings timeline items that are in a conflict (data-conflict) and only those', async () => {
      render(<App />)
      expect((await screen.findByRole('button', { name: /Late brake/ })).getAttribute('data-conflict')).toBe('true')
      expect(screen.getByRole('button', { name: /Odd dates/ }).getAttribute('data-conflict')).toBe('true')
      expect(screen.getByRole('button', { name: /Fine one/ }).getAttribute('data-conflict')).not.toBe('true')
    })

    it('"Show on timeline" switches to the timeline, keeps filters and selects the milestone', async () => {
      window.location.hash = '#view=conflicts&team=Aero'
      render(<App />)
      fireEvent.click((await screen.findAllByRole('button', { name: /Show on timeline/ }))[0])
      await waitFor(() => expect(window.location.hash).toBe('#team=Aero'))
      const item = await screen.findByRole('button', { name: /Late brake/ })
      expect(item.getAttribute('aria-pressed')).toBe('true')
      expect(within(screen.getByRole('complementary')).getByRole('heading', { level: 2, name: /Late brake/ })).toBeTruthy()
    })
  })

  describe('changes since the previous snapshot', () => {
    const SNAP = `${BASE}data/snapshots/`
    it('shows the moved count and lists the move in the Changes tab', async () => {
      const prev: SheetData = { ...LATEST_DATA, fetchedAt: '2026-11-24T06:00:00.000Z', milestones: [ms('Aero', 'Stored milestone', '2026-09-20', '2026-09-30')] }
      stubFetch({
        [LATEST]: json(LATEST_DATA),
        [`${SNAP}index.json`]: json(['2026-11-24.json.gz']),
        [`${SNAP}2026-11-24.json.gz`]: () => new Response(new Uint8Array(packSnapshot(prev))),
      })
      render(<App />)
      fireEvent.click(await screen.findByRole('button', { name: '1 moved since last import' }))
      expect(await screen.findByText('Goal moved')).toBeTruthy()
      expect(screen.getByText(/\+6 d/)).toBeTruthy()
      expect(window.location.hash).toBe('#view=changes')
    })
  })

  describe('summary strip', () => {
    // Today 2026-12-04 (Fri); this week ends Sun 2026-12-06.
    // Due this week: Aero soon, HR soon. Overdue: Aero late. Conflicts: Aero late (overdue), HR odd dates (goal > deadline).
    const SUMMARY_DATA: SheetData = {
      fetchedAt: '2026-12-01T06:00:00.000Z',
      milestones: [
        ms('Aero', 'Aero soon', '2026-12-05', '2026-12-05'),
        ms('HR', 'HR soon', '2026-12-04', '2026-12-04'),
        ms('Aero', 'Aero late', '2026-11-10', '2026-11-20'),
        ms('Chassis', 'Chassis next week', '2026-12-08', '2026-12-10'),
        ms('HR', 'HR odd dates', '2026-12-20', '2026-12-10'),
      ],
      warnings: [],
    }
    const tile = (name: string) => screen.findByRole('button', { name })

    beforeEach(() => {
      window.location.hash = ''
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2026, 11, 4))
      stubFetch({ [LATEST]: json(SUMMARY_DATA) })
    })
    afterEach(() => {
      vi.useRealTimers()
      window.location.hash = ''
    })

    it('shows the counters for all milestones', async () => {
      render(<App />)
      expect(await tile('2 due this week')).toBeTruthy()
      expect(screen.getByRole('button', { name: '1 overdue' })).toBeTruthy()
      expect(screen.getByRole('button', { name: '2 conflicts' })).toBeTruthy()
      const moved = screen.getByRole('button', { name: /moved since last import/ }) as HTMLButtonElement
      expect(moved.disabled).toBe(true)
    })

    it('"due this week" opens Upcoming with range=week', async () => {
      render(<App />)
      fireEvent.click(await tile('2 due this week'))
      await waitFor(() => expect(window.location.hash).toBe('#view=upcoming&range=week'))
      expect(await screen.findByRole('button', { name: /Aero soon/ })).toBeTruthy()
      expect(screen.getByRole('button', { name: /HR soon/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Chassis next week/ })).toBeNull()
    })

    it('"overdue" shows the timeline filtered to status=overdue', async () => {
      render(<App />)
      fireEvent.click(await tile('1 overdue'))
      await waitFor(() => expect(window.location.hash).toBe('#status=overdue'))
      expect(await screen.findByRole('button', { name: /Aero late/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Aero soon/ })).toBeNull()
      expect(screen.queryByRole('button', { name: /HR odd dates/ })).toBeNull()
    })

    it('"conflicts" opens the Conflicts view', async () => {
      render(<App />)
      fireEvent.click(await tile('2 conflicts'))
      await waitFor(() => expect(window.location.hash).toBe('#view=conflicts'))
      expect(await screen.findAllByRole('button', { name: /Show on timeline/ })).toHaveLength(2)
    })

    it('tile clicks keep the other active filters', async () => {
      window.location.hash = '#team=Aero'
      render(<App />)
      fireEvent.click(await tile('1 due this week'))
      await waitFor(() => expect(window.location.hash).toBe('#view=upcoming&team=Aero&range=week'))
      // The week range hides the late Aero milestone, so go back to the team-only filter first.
      window.location.hash = '#team=Aero'
      fireEvent.click(await tile('1 overdue'))
      await waitFor(() => expect(window.location.hash).toBe('#team=Aero&status=overdue'))
      window.location.hash = '#team=Aero'
      fireEvent.click(await tile('1 conflicts'))
      await waitFor(() => expect(window.location.hash).toBe('#view=conflicts&team=Aero'))
    })

    it.each([
      ['due', '2 due this week', '#view=upcoming&range=week', () => screen.findByRole('button', { name: /Aero soon/ })],
      ['overdue', '1 overdue', '#status=overdue', () => screen.findByRole('button', { name: /Aero late/ })],
      ['conflicts', '2 conflicts', '#view=conflicts', () => screen.findAllByRole('button', { name: /Show on timeline/ })],
    ])('reloading with the hash from the %s tile shows the same view', async (_id, name, hash, expectShown) => {
      render(<App />)
      fireEvent.click(await tile(name))
      await waitFor(() => expect(window.location.hash).toBe(hash))
      cleanup() // simulate a reload: same URL, fresh app
      render(<App />)
      expect(await expectShown()).toBeTruthy()
      expect(window.location.hash).toBe(hash)
    })

    it('the "overdue" reload shows only overdue items and the "due" reload only this week', async () => {
      window.location.hash = '#status=overdue'
      render(<App />)
      expect(await screen.findByRole('button', { name: /Aero late/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /HR soon/ })).toBeNull()
      cleanup()
      window.location.hash = '#view=upcoming&range=week'
      render(<App />)
      expect(await screen.findByRole('button', { name: /HR soon/ })).toBeTruthy()
      expect(screen.queryByRole('button', { name: /Chassis next week/ })).toBeNull()
    })

    it('counters respect a team filter', async () => {
      window.location.hash = '#team=HR'
      render(<App />)
      expect(await tile('1 due this week')).toBeTruthy() // HR soon
      expect(screen.getByRole('button', { name: '0 overdue' })).toBeTruthy() // Aero late is hidden
      expect(screen.getByRole('button', { name: '1 conflicts' })).toBeTruthy() // only HR odd dates
    })

    it('counters update when the filter changes via the hash', async () => {
      render(<App />)
      await tile('2 due this week')
      window.location.hash = '#team=Aero'
      expect(await tile('1 due this week')).toBeTruthy()
      expect(screen.getByRole('button', { name: '1 overdue' })).toBeTruthy()
    })

    it('the filter bar offers the "This week" range', async () => {
      window.location.hash = '#range=week'
      render(<App />)
      await tile('2 due this week')
      expect((screen.getByLabelText('Range') as HTMLSelectElement).value).toBe('week')
      expect(screen.getByRole('option', { name: 'This week' })).toBeTruthy()
    })
  })
})
