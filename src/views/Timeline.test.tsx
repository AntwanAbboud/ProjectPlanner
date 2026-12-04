// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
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

function renderTimeline(milestones: Milestone[], props: { selectedKey?: string; onSelect?: (m: Milestone) => void } = {}) {
  const onSelect = props.onSelect ?? vi.fn()
  return render(<Timeline milestones={milestones} today={TODAY} selectedKey={props.selectedKey} onSelect={onSelect} />)
}

const item = (title: string) => screen.getByRole('button', { name: title })
const svgWidth = (c: HTMLElement) => Number(c.querySelector('svg')!.getAttribute('width'))

describe('Timeline', () => {
  it('draws one lane label per team', () => {
    const { container } = renderTimeline([
      ms({ team: 'Chassis', goal: '2026-10-05' }),
      ms({ team: 'Aero', goal: '2026-10-06' }),
      ms({ team: 'Chassis', goal: '2026-10-07' }),
    ])
    const texts = Array.from(container.querySelectorAll('text')).map((t) => t.textContent)
    expect(texts.filter((t) => t === 'Chassis')).toHaveLength(1)
    expect(texts.filter((t) => t === 'Aero')).toHaveLength(1)
  })

  it('draws an item per dated milestone with its status', () => {
    renderTimeline([
      ms({ title: 'Done one', done: true, deadline: '2026-09-01' }),
      ms({ title: 'Late one', deadline: '2026-09-20' }),
      ms({ title: 'Open one', goal: '2026-09-20', deadline: '2026-10-20' }),
    ])
    expect(item('Done one').getAttribute('data-status')).toBe('done')
    expect(item('Late one').getAttribute('data-status')).toBe('overdue')
    expect(item('Open one').getAttribute('data-status')).toBe('open')
    expect(item('Open one').querySelector('title')?.textContent).toBe('Open one')
  })

  it('draws goal and deadline markers only for the dates that exist', () => {
    renderTimeline([
      ms({ title: 'Both', goal: '2026-10-05', deadline: '2026-10-15' }),
      ms({ title: 'Goal only', goal: '2026-10-05' }),
      ms({ title: 'Deadline only', deadline: '2026-10-15' }),
      ms({ title: 'Reversed', goal: '2026-10-20', deadline: '2026-10-10' }),
    ])
    const markers = (title: string) =>
      Array.from(item(title).querySelectorAll('[data-marker]')).map((m) => m.getAttribute('data-marker'))
    expect(markers('Both').sort()).toEqual(['deadline', 'goal'])
    expect(markers('Goal only')).toEqual(['goal'])
    expect(markers('Deadline only')).toEqual(['deadline'])
    expect(markers('Reversed').sort()).toEqual(['deadline', 'goal'])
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

  it('draws a today line', () => {
    renderTimeline([ms({ goal: '2026-10-05' })])
    expect(screen.getByTestId('today-line')).toBeTruthy()
  })

  it('zoom buttons toggle aria-pressed (default Month) and change the SVG width', () => {
    const { container } = renderTimeline([ms({ goal: '2026-09-01', deadline: '2026-12-01' })])
    const pressed = () =>
      ['Week', 'Month', 'Season'].filter((z) => screen.getByRole('button', { name: z }).getAttribute('aria-pressed') === 'true')
    expect(pressed()).toEqual(['Month'])
    const month = svgWidth(container)

    fireEvent.click(screen.getByRole('button', { name: 'Week' }))
    expect(pressed()).toEqual(['Week'])
    const week = svgWidth(container)

    fireEvent.click(screen.getByRole('button', { name: 'Season' }))
    expect(pressed()).toEqual(['Season'])
    const season = svgWidth(container)

    expect(week).toBeGreaterThan(month)
    expect(month).toBeGreaterThan(season)
    expect(season).toBeGreaterThan(0)
  })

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

  it('renders imported text literally, never as HTML', () => {
    const { container } = renderTimeline([ms({ team: '<b>x</b>', title: '<b>x</b>', goal: '2026-10-05' })])
    expect(container.querySelector('b')).toBeNull()
    expect(item('<b>x</b>').querySelector('title')?.textContent).toBe('<b>x</b>')
  })
})
