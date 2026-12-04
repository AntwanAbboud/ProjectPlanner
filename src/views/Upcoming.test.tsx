// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { Upcoming } from './Upcoming'
import type { Milestone } from '../domain/types'

const TODAY = '2026-12-04' // Friday; week starts 2026-11-30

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

function renderUpcoming(milestones: Milestone[], props: { weeks?: number; selectedKey?: string; onSelect?: (m: Milestone) => void } = {}) {
  const onSelect = props.onSelect ?? vi.fn()
  render(<Upcoming milestones={milestones} today={TODAY} weeks={props.weeks ?? 4} selectedKey={props.selectedKey} onSelect={onSelect} />)
  return onSelect
}

describe('Upcoming', () => {
  it('renders one headed group per week with the milestones due in it', () => {
    renderUpcoming([
      ms({ title: 'Wing concept', deadline: '2026-12-10' }),
      ms({ title: 'Brake test', deadline: '2026-12-05' }),
      ms({ title: 'Seat fit', deadline: '2026-12-11' }),
    ])
    expect(screen.getByText('Week of 2026-11-30')).toBeTruthy()
    expect(screen.getByText('Week of 2026-12-07')).toBeTruthy()
    const second = screen.getByText('Week of 2026-12-07').closest('section, li, div')!
    expect(within(second as HTMLElement).getByText(/Wing concept/)).toBeTruthy()
    expect(within(second as HTMLElement).getByText(/Seat fit/)).toBeTruthy()
    expect(within(second as HTMLElement).queryByText(/Brake test/)).toBeNull()
  })

  it('lists weeks in ascending order and omits empty weeks', () => {
    renderUpcoming([ms({ deadline: '2026-12-22' }), ms({ deadline: '2026-12-05' })])
    const headings = screen.getAllByText(/^Week of /).map((h) => h.textContent)
    expect(headings).toEqual(['Week of 2026-11-30', 'Week of 2026-12-21'])
    expect(screen.queryByText('Week of 2026-12-07')).toBeNull()
  })

  it('shows each milestone as a button with its title as the accessible name', () => {
    renderUpcoming([ms({ title: 'Wing concept', team: 'Aero', deadline: '2026-12-10' })])
    expect(screen.getByRole('button', { name: /Wing concept/ })).toBeTruthy()
  })

  it('shows the team of each milestone', () => {
    renderUpcoming([ms({ title: 'Wing concept', team: 'Aero', deadline: '2026-12-10' })])
    expect(screen.getByText(/Aero/)).toBeTruthy()
  })

  it('excludes done and overdue milestones and ones beyond the horizon', () => {
    renderUpcoming(
      [
        ms({ title: 'Finished', done: true, deadline: '2026-12-10' }),
        ms({ title: 'Late', deadline: '2026-12-01' }),
        ms({ title: 'Far away', deadline: '2027-03-01' }),
        ms({ title: 'Valid', deadline: '2026-12-10' }),
      ],
      { weeks: 2 },
    )
    expect(screen.getByRole('button', { name: /Valid/ })).toBeTruthy()
    for (const t of ['Finished', 'Late', 'Far away']) expect(screen.queryByRole('button', { name: new RegExp(t) })).toBeNull()
  })

  it('shows an empty-state message when nothing is upcoming', () => {
    renderUpcoming([ms({ done: true, deadline: '2026-12-10' })])
    expect(screen.getByText(/Nothing upcoming/i)).toBeTruthy()
    expect(screen.queryByText(/^Week of /)).toBeNull()
  })

  it('clicking a milestone calls onSelect with that milestone', () => {
    const wing = ms({ title: 'Wing concept', deadline: '2026-12-10' })
    const onSelect = renderUpcoming([wing, ms({ title: 'Other', deadline: '2026-12-11' })])
    fireEvent.click(screen.getByRole('button', { name: /Wing concept/ }))
    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(wing)
  })

  it('marks the selected milestone with aria-pressed', () => {
    const wing = ms({ title: 'Wing concept', deadline: '2026-12-10' })
    renderUpcoming([wing, ms({ title: 'Other', deadline: '2026-12-11' })], { selectedKey: wing.key })
    expect(screen.getByRole('button', { name: /Wing concept/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /Other/ }).getAttribute('aria-pressed')).toBe('false')
  })

  it('renders imported text as text, not HTML', () => {
    const { container } = render(
      <Upcoming milestones={[ms({ title: '<img src=x onerror=alert(1)>', deadline: '2026-12-10' })]} today={TODAY} weeks={4} onSelect={() => {}} />,
    )
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText(/<img src=x/)).toBeTruthy()
  })
})
