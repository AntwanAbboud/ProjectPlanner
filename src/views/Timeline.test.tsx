// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { Timeline } from './Timeline'
import type { Milestone } from '../domain/types'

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

type Extra = {
  selectedKey?: string
  onSelect?: (m: Milestone) => void
  conflictKeys?: Set<string>
}

function renderTimeline(milestones: Milestone[], props: Extra = {}) {
  const onSelect = props.onSelect ?? vi.fn()
  return render(
    <Timeline
      milestones={milestones}
      today={TODAY}
      selectedKey={props.selectedKey}
      conflictKeys={props.conflictKeys}
      onSelect={onSelect}
    />,
  )
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Timeline item by team + title (aria-label is "<team>: <title>, ..."). */
const item = (title: string, team = 'Aero') => screen.getByRole('button', { name: new RegExp(`^${esc(team)}: ${esc(title)}(,|$)`) })
const queryItem = (title: string, team = 'Aero') =>
  screen.queryByRole('button', { name: new RegExp(`^${esc(team)}: ${esc(title)}(,|$)`) })
const scroller = () => screen.getByTestId('timeline-scroller')
/** jsdom has no layout; the widest svg tracks the time scale (px per day). */
const scaleWidth = () => Math.max(...Array.from(scroller().querySelectorAll('svg')).map((s) => Number(s.getAttribute('width'))))
const markers = (el: Element) => Array.from(el.querySelectorAll('[data-marker]')).map((m) => m.getAttribute('data-marker'))
const pressed = () =>
  ['2 weeks', 'Month', 'Quarter', 'Season'].filter(
    (z) => screen.getByRole('button', { name: z }).getAttribute('aria-pressed') === 'true',
  )
const showPast = () => fireEvent.click(screen.getByLabelText(/^Show past/))
const zoom = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('Timeline structure', () => {
  it('draws one lane label per team with its open-milestone count and a collapse button', () => {
    renderTimeline([
      ms({ team: 'Chassis', goal: '2026-10-05' }),
      ms({ team: 'Chassis', goal: '2026-10-07' }),
      ms({ team: 'Chassis', goal: '2026-09-01', done: true }),
      ms({ team: 'Aero', goal: '2026-10-06' }),
    ])
    expect(screen.getAllByText('Chassis')).toHaveLength(1)
    expect(screen.getAllByText('Aero')).toHaveLength(1)
    const chassis = screen.getByRole('button', { name: 'Collapse Chassis' }).parentElement!
    expect(chassis.textContent).toContain('Chassis')
    expect(chassis.textContent).toMatch(/\b2\b/) // 2 open, the done one is not counted
    const aero = screen.getByRole('button', { name: 'Collapse Aero' }).parentElement!
    expect(aero.textContent).toMatch(/\b1\b/)
  })

  it('has a scroll container with month and ISO week labels in the header', () => {
    renderTimeline([ms({ goal: '2026-10-05' })])
    const text = scroller().textContent ?? ''
    expect(text).toMatch(/Oct 2026/)
    expect(text).toMatch(/41/) // ISO week of Mon 2026-10-05
  })

  it('draws a today line', () => {
    renderTimeline([ms({ goal: '2026-10-05' })])
    expect(screen.getByTestId('today-line')).toBeTruthy()
  })

  it('skips undated milestones and notes how many were skipped', () => {
    renderTimeline([ms({ title: 'Dated', goal: '2026-10-05' }), ms({ title: 'No date 1' }), ms({ title: 'No date 2' })])
    expect(item('Dated')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /No date/ })).toBeNull()
    expect(screen.getByText('2 milestones without dates are not shown')).toBeTruthy()
  })

  it('has no undated note when every milestone has a date', () => {
    renderTimeline([ms({ goal: '2026-10-05' })])
    expect(screen.queryByText(/without dates are not shown/)).toBeNull()
  })

  it('renders imported text literally, never as HTML', () => {
    const { container } = renderTimeline([ms({ team: '<b>x</b>', title: '<i>y</i>', goal: '2026-10-05' })])
    expect(container.querySelector('b')).toBeNull()
    expect(container.querySelector('i')).toBeNull()
    expect(item('<i>y</i>', '<b>x</b>').querySelector('title')?.textContent).toContain('<i>y</i>')
  })
})

describe('Timeline items', () => {
  it('sets data-status and an aria-label of "<team>: <title>, goal 20 Sep, <status>"', () => {
    renderTimeline([
      ms({ title: 'Done one', done: true, goal: '2026-09-05', deadline: '2026-09-10' }),
      ms({ title: 'Late one', goal: '2026-09-20', deadline: '2026-09-25' }),
      ms({ title: 'Open one', goal: '2026-10-20', deadline: '2026-11-20' }),
    ])
    showPast()
    expect(item('Done one').getAttribute('data-status')).toBe('done')
    expect(item('Late one').getAttribute('data-status')).toBe('overdue')
    expect(item('Open one').getAttribute('data-status')).toBe('open')
    expect(item('Late one').getAttribute('aria-label')).toBe('Aero: Late one, goal 20 Sep, overdue')
    expect(item('Open one').getAttribute('aria-label')).toBe('Aero: Open one, goal 20 Oct, open')
    expect(item('Done one').getAttribute('aria-label')).toBe('Aero: Done one, goal 5 Sep, done')
  })

  it('omits the goal part of the aria-label when there is no goal', () => {
    renderTimeline([ms({ title: 'Only deadline', deadline: '2026-09-25' })])
    expect(item('Only deadline').getAttribute('aria-label')).toBe('Aero: Only deadline, overdue')
  })

  it('has a <title> tooltip with title and team', () => {
    renderTimeline([ms({ title: 'Open one', goal: '2026-10-20', deadline: '2026-11-20', responsible: ['Sixten'] })])
    const tip = item('Open one').querySelector('title')?.textContent ?? ''
    expect(tip).toContain('Open one')
    expect(tip).toContain('Aero')
    expect(tip).toContain('Sixten')
  })

  it('shows a check glyph for done and an exclamation mark for overdue', () => {
    renderTimeline([
      ms({ title: 'Done one', done: true, goal: '2026-09-05' }),
      ms({ title: 'Late one', goal: '2026-09-05', deadline: '2026-09-20' }),
      ms({ title: 'Open one', goal: '2026-10-20' }),
    ])
    showPast()
    expect(item('Done one').textContent).toContain('✓')
    expect(item('Done one').textContent).not.toContain('!')
    expect(item('Late one').textContent).toContain('!')
    expect(item('Late one').textContent).not.toContain('✓')
    expect(item('Open one').textContent).not.toMatch(/[✓!]/)
  })

  it('draws the goal as a diamond path', () => {
    renderTimeline([ms({ title: 'G', goal: '2026-10-05' })])
    const goal = item('G').querySelector('[data-marker="goal"]')!
    expect(goal.tagName.toLowerCase()).toBe('path')
  })

  it('hides deadline ticks by default and shows them after the "Show hard deadlines" toggle', () => {
    renderTimeline([ms({ title: 'Both', goal: '2026-10-05', deadline: '2026-10-15' })])
    expect(markers(item('Both'))).toEqual(['goal'])
    const box = screen.getByRole('checkbox', { name: 'Show hard deadlines' }) as HTMLInputElement
    expect(box.checked).toBe(false)
    fireEvent.click(box)
    expect(box.checked).toBe(true)
    expect(markers(item('Both')).sort()).toEqual(['deadline', 'goal'])
    fireEvent.click(box)
    expect(markers(item('Both'))).toEqual(['goal'])
  })

  it('still draws the deadline tick of a deadline-only milestone while deadlines are hidden', () => {
    renderTimeline([ms({ title: 'Only deadline', deadline: '2026-10-15' }), ms({ title: 'Only goal', goal: '2026-10-05' })])
    expect(markers(item('Only deadline'))).toEqual(['deadline'])
    expect(markers(item('Only goal'))).toEqual(['goal'])
  })

  it('draws car-critical glyphs larger than normal ones', () => {
    renderTimeline([
      ms({ title: 'Normal', goal: '2026-10-05' }),
      ms({ title: 'Critical', goal: '2026-10-05', relevance: 'Car-critical' }),
    ])
    const d = (t: string) => item(t).querySelector('[data-marker="goal"]')!.getAttribute('d')
    expect(d('Critical')).toBeTruthy()
    expect(d('Critical')).not.toBe(d('Normal'))
  })

  it('marks only conflictKeys members with data-conflict="true"', () => {
    const a = ms({ title: 'In conflict', goal: '2026-10-05' })
    const b = ms({ title: 'Fine', goal: '2026-10-06' })
    renderTimeline([a, b], { conflictKeys: new Set([a.key]) })
    expect(item('In conflict').getAttribute('data-conflict')).toBe('true')
    expect(item('Fine').getAttribute('data-conflict')).not.toBe('true')
  })

  it('has no conflict marks without conflictKeys', () => {
    renderTimeline([ms({ title: 'Fine', goal: '2026-10-06' })])
    expect(item('Fine').getAttribute('data-conflict')).not.toBe('true')
  })
})

describe('Timeline selection', () => {
  it('calls onSelect with the clicked milestone and marks the selected item', () => {
    const a = ms({ title: 'A', goal: '2026-10-05' })
    const b = ms({ title: 'B', goal: '2026-10-06' })
    const onSelect = vi.fn()
    renderTimeline([a, b], { selectedKey: a.key, onSelect })
    expect(item('A').getAttribute('aria-pressed')).toBe('true')
    expect(item('B').getAttribute('aria-pressed')).not.toBe('true')
    fireEvent.click(item('B'))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(b)
  })

  it('selects with Enter and Space', () => {
    const a = ms({ title: 'A', goal: '2026-10-05' })
    const onSelect = vi.fn()
    renderTimeline([a], { onSelect })
    expect(item('A').getAttribute('tabindex')).toBe('0')
    fireEvent.keyDown(item('A'), { key: 'Enter' })
    fireEvent.keyDown(item('A'), { key: ' ' })
    expect(onSelect).toHaveBeenCalledTimes(2)
    expect(onSelect).toHaveBeenCalledWith(a)
  })
})

describe('Timeline lane collapse', () => {
  it('hides a lane\'s items on collapse and flips the button to "Expand <team>"', () => {
    renderTimeline([ms({ title: 'A1', team: 'Aero', goal: '2026-10-05' }), ms({ title: 'C1', team: 'Chassis', goal: '2026-10-05' })])
    expect(queryItem('A1')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Aero' }))
    expect(queryItem('A1')).toBeNull()
    expect(queryItem('C1', 'Chassis')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Collapse Aero' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Expand Aero' }))
    expect(queryItem('A1')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Collapse Aero' })).toBeTruthy()
  })
})

describe('Timeline All teams lane', () => {
  const shared = (team: string) =>
    ms({ team, title: 'Brake review', goal: '2026-10-05', deadline: '2026-10-09' })

  it('appears only when milestones are shared and shows a ×N teams badge', () => {
    renderTimeline([shared('Aero'), shared('Chassis'), shared('HR')])
    expect(screen.getByText('All teams')).toBeTruthy()
    // Collapsed by default: no marker until expanded.
    expect(screen.queryAllByRole('button', { name: /Brake review/ })).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Expand All teams' }))
    expect(screen.getByRole('button', { name: 'Collapse All teams' })).toBeTruthy()
    expect(screen.getByText(/×3 teams/)).toBeTruthy()
    // Merged into one marker, not repeated in the team lanes.
    expect(screen.getAllByRole('button', { name: /Brake review/ })).toHaveLength(1)
  })

  it('is absent without shared milestones (same title, different dates)', () => {
    renderTimeline([
      ms({ team: 'Aero', title: 'Brake review', goal: '2026-10-05' }),
      ms({ team: 'Chassis', title: 'Brake review', goal: '2026-10-06' }),
    ])
    expect(screen.queryByText('All teams')).toBeNull()
    expect(screen.queryByText(/×\d+ teams/)).toBeNull()
    expect(screen.getAllByRole('button', { name: /Brake review/ })).toHaveLength(2)
  })
})

describe('Timeline zoom', () => {
  const data = () => [ms({ goal: '2026-09-01', deadline: '2026-12-01' })]

  it('has a Zoom group with presets; Month is pressed by default', () => {
    renderTimeline(data())
    const group = screen.getByRole('group', { name: 'Zoom' })
    expect(group.contains(screen.getByRole('button', { name: 'Month' }))).toBe(true)
    expect(group.contains(screen.getByRole('button', { name: 'Today' }))).toBe(true)
    expect(pressed()).toEqual(['Month'])
  })

  it('preset buttons set aria-pressed and scale the timeline', () => {
    renderTimeline(data())
    const month = scaleWidth()
    zoom('2 weeks')
    expect(pressed()).toEqual(['2 weeks'])
    const two = scaleWidth()
    zoom('Quarter')
    expect(pressed()).toEqual(['Quarter'])
    const quarter = scaleWidth()
    zoom('Season')
    expect(pressed()).toEqual(['Season'])
    const season = scaleWidth()
    expect(two).toBeGreaterThan(month)
    expect(month).toBeGreaterThan(quarter)
    expect(quarter).toBeGreaterThan(season)
    expect(season).toBeGreaterThan(0)
  })

  it('Ctrl+wheel zooms continuously (no preset pressed); plain wheel does not', () => {
    renderTimeline(data())
    const before = scaleWidth()
    fireEvent.wheel(scroller(), { deltaY: -200, clientX: 300 })
    expect(scaleWidth()).toBe(before)
    expect(pressed()).toEqual(['Month'])

    fireEvent.wheel(scroller(), { ctrlKey: true, deltaY: -200, clientX: 300 })
    const zoomedIn = scaleWidth()
    expect(zoomedIn).toBeGreaterThan(before)
    expect(pressed()).toEqual([])

    fireEvent.wheel(scroller(), { ctrlKey: true, deltaY: 400, clientX: 300 })
    expect(scaleWidth()).toBeLessThan(zoomedIn)
  })

  it('Ctrl+wheel is clamped to the zoom limits', () => {
    renderTimeline(data())
    for (let i = 0; i < 30; i++) fireEvent.wheel(scroller(), { ctrlKey: true, deltaY: 500, clientX: 0 })
    const min = scaleWidth()
    fireEvent.wheel(scroller(), { ctrlKey: true, deltaY: 500, clientX: 0 })
    expect(scaleWidth()).toBe(min)
    for (let i = 0; i < 60; i++) fireEvent.wheel(scroller(), { ctrlKey: true, deltaY: -500, clientX: 0 })
    const max = scaleWidth()
    fireEvent.wheel(scroller(), { ctrlKey: true, deltaY: -500, clientX: 0 })
    expect(scaleWidth()).toBe(max)
  })

  it('keyboard + and - zoom, but not while typing in an input', () => {
    renderTimeline(data())
    const before = scaleWidth()
    fireEvent.keyDown(document.body, { key: '+' })
    const zoomedIn = scaleWidth()
    expect(zoomedIn).toBeGreaterThan(before)
    fireEvent.keyDown(document.body, { key: '-' })
    fireEvent.keyDown(document.body, { key: '-' })
    expect(scaleWidth()).toBeLessThan(zoomedIn)

    const box = screen.getByRole('checkbox', { name: 'Show hard deadlines' })
    const w = scaleWidth()
    fireEvent.keyDown(box, { key: '+' })
    expect(scaleWidth()).toBe(w)
  })

  it('the Today button re-centres on today', () => {
    renderTimeline(data())
    scroller().scrollLeft = 5000
    fireEvent.click(screen.getByRole('button', { name: 'Today' }))
    expect(scroller().scrollLeft).not.toBe(5000)
    scroller().scrollLeft = 0
    fireEvent.keyDown(document.body, { key: 't' })
    expect(scroller().scrollLeft).toBeGreaterThan(0)
  })
})

describe('Timeline waterfall', () => {
  const rowY = (title: string) => {
    const g = item(title)
    return Number(g.querySelector('[data-marker="goal"]')!.getAttribute('d')!.match(/^M[\d.]+ ([\d.]+)/)![1])
  }

  it('gives every milestone of a team its own row, ordered by date, at every zoom', () => {
    const items = [
      ms({ title: 'Third', goal: '2026-10-20' }),
      ms({ title: 'First', goal: '2026-10-03' }),
      ms({ title: 'Second', goal: '2026-10-04' }),
    ]
    renderTimeline(items)
    for (const z of ['Month', 'Season']) {
      zoom(z)
      expect(rowY('First')).toBeLessThan(rowY('Second'))
      expect(rowY('Second')).toBeLessThan(rowY('Third'))
    }
  })

  it('never draws cluster bubbles', () => {
    renderTimeline(Array.from({ length: 5 }, (_, i) => ms({ title: `Close ${i + 1}`, goal: `2026-10-0${i + 3}` })))
    zoom('Season')
    expect(screen.queryByText(/^\+\d+$/)).toBeNull()
    expect(queryItem('Close 1')).toBeTruthy()
  })
})

describe('Timeline past work', () => {
  const data = () => [
    ms({ title: 'Old done', goal: '2026-09-01', deadline: '2026-09-10', done: true }),
    ms({ title: 'Overdue', goal: '2026-09-01', deadline: '2026-09-10' }),
    ms({ title: 'Future done', goal: '2026-11-01', done: true }),
  ]
  it('hides done milestones that ended before today, but keeps overdue and future ones', () => {
    renderTimeline(data())
    expect(queryItem('Old done')).toBeNull()
    expect(queryItem('Overdue')).toBeTruthy()
    expect(queryItem('Future done')).toBeTruthy()
  })
  it('says how many done milestones are hidden', () => {
    renderTimeline(data())
    expect(screen.getByLabelText('Show past (1 done hidden)')).toBeTruthy()
  })
  it('does not hide past done milestones when the status filter asks for done', () => {
    render(<Timeline milestones={data()} today={TODAY} showDone onSelect={vi.fn()} />)
    expect(queryItem('Old done')).toBeTruthy()
  })
  it('shows them again with "Show past"', () => {
    renderTimeline(data())
    showPast()
    expect(queryItem('Old done')).toBeTruthy()
  })
})

describe('Timeline month header', () => {
  it('does not draw a month label that would run into the next one', () => {
    // Range starts 30 Aug, so August is only 2 days wide.
    renderTimeline([ms({ title: 'A', goal: '2026-09-06' }), ms({ title: 'B', goal: '2026-11-20' })])
    const header = scroller().querySelector('.tl-header')!.textContent!
    expect(header).not.toContain('Aug 2026')
    expect(header).toMatch(/^Aug Sep 2026|^AugSep 2026/)
    expect(header).toContain('Sep 2026')
  })
})

describe('Timeline find box', () => {
  const pickResult = (title: string) =>
    fireEvent.click(within(screen.getByRole('list', { name: 'Matching milestones' })).getByRole('button', { name: new RegExp(title) }))
  const find = (q: string) => fireEvent.change(screen.getByLabelText('Find milestone'), { target: { value: q } })
  it('lists matches among the milestones it was given and selects the picked one', () => {
    const onSelect = vi.fn()
    renderTimeline([ms({ title: 'Brake test', goal: '2026-10-05' }), ms({ title: 'Wing design', goal: '2026-10-06' })], { onSelect })
    find('brake')
    const results = screen.getByRole('list', { name: 'Matching milestones' })
    expect(results.textContent).toContain('Brake test')
    expect(results.textContent).not.toContain('Wing design')
    pickResult('Brake test')
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ title: 'Brake test' }))
  })
  it('shows a hidden past done milestone and expands a collapsed lane when picked', () => {
    renderTimeline([ms({ title: 'Old done', goal: '2026-09-01', done: true }), ms({ title: 'Other', goal: '2026-10-05' })])
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Aero' }))
    expect(queryItem('Other')).toBeNull()
    find('old done')
    pickResult('Old done')
    expect(queryItem('Old done')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Collapse Aero' })).toBeTruthy()
  })
  it('says so when nothing matches', () => {
    renderTimeline([ms({ title: 'A', goal: '2026-10-05' })])
    find('zzz')
    expect(screen.getByText(/No match/)).toBeTruthy()
  })
})

describe('Timeline axis cost', () => {
  it('draws a handful of nodes for the weekend/week grid however long the range is', () => {
    renderTimeline([ms({ title: 'Early', goal: '2022-01-10' }), ms({ title: 'Late', goal: '2027-06-10' })])
    expect(scroller().querySelectorAll('svg *').length).toBeLessThan(600)
  })
})

describe('Timeline status colours', () => {
  const fillOf = (title: string) => item(title).querySelector('[data-marker="goal"]')!.getAttribute('fill')
  it('uses green for done, red for overdue, yellow for behind and gray for open', () => {
    renderTimeline([
      ms({ title: 'D', goal: '2026-09-01', done: true }),
      ms({ title: 'R', goal: '2026-08-01', deadline: '2026-09-01' }),
      ms({ title: 'Y', goal: '2026-09-01', deadline: '2026-11-01' }),
      ms({ title: 'G', goal: '2026-11-01', deadline: '2026-12-01' }),
    ])
    showPast()
    expect(item('Y').getAttribute('data-status')).toBe('behind')
    expect(fillOf('D')).toBe('var(--green)')
    expect(fillOf('R')).toBe('var(--red)')
    expect(fillOf('Y')).toBe('var(--yellow)')
    expect(fillOf('G')).toBe('var(--gray)')
  })
})

describe('Timeline drag pan', () => {
  it('dragging the background scrolls the container', () => {
    renderTimeline([ms({ title: 'A', goal: '2026-10-05' })])
    scroller().scrollLeft = 100
    fireEvent.pointerDown(scroller(), { clientX: 200, clientY: 50, button: 0, pointerId: 1 })
    fireEvent.pointerMove(scroller(), { clientX: 150, clientY: 50, pointerId: 1 })
    fireEvent.pointerUp(scroller(), { clientX: 150, clientY: 50, pointerId: 1 })
    expect(scroller().scrollLeft).toBe(150)
  })

  it('a drag of more than 4 px does not select; a plain click does', () => {
    const a = ms({ title: 'A', goal: '2026-10-05' })
    const onSelect = vi.fn()
    renderTimeline([a], { onSelect })
    fireEvent.pointerDown(scroller(), { clientX: 200, clientY: 50, button: 0, pointerId: 1 })
    fireEvent.pointerMove(scroller(), { clientX: 190, clientY: 50, pointerId: 1 })
    fireEvent.pointerUp(scroller(), { clientX: 190, clientY: 50, pointerId: 1 })
    fireEvent.click(item('A'))
    expect(onSelect).not.toHaveBeenCalled()

    fireEvent.pointerDown(item('A'), { clientX: 300, clientY: 50, button: 0, pointerId: 1 })
    fireEvent.pointerUp(item('A'), { clientX: 300, clientY: 50, pointerId: 1 })
    fireEvent.click(item('A'))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(a)
  })

  it('a movement of at most 4 px still counts as a click', () => {
    const a = ms({ title: 'A', goal: '2026-10-05' })
    const onSelect = vi.fn()
    renderTimeline([a], { onSelect })
    fireEvent.pointerDown(item('A'), { clientX: 200, clientY: 50, button: 0, pointerId: 1 })
    fireEvent.pointerMove(scroller(), { clientX: 203, clientY: 50, pointerId: 1 })
    fireEvent.pointerUp(scroller(), { clientX: 203, clientY: 50, pointerId: 1 })
    fireEvent.click(item('A'))
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(a)
  })
})
