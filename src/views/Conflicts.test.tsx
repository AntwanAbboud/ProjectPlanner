// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Conflicts } from './Conflicts'
import type { Conflict } from '../domain/conflicts'
import type { Milestone } from '../domain/types'

afterEach(cleanup)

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
function conflict(p: Partial<Conflict> & Pick<Conflict, 'keys'>): Conflict {
  return { id: `c-${++n}`, kind: 'overdue', severity: 'medium', message: 'Something is wrong', ...p }
}

const wing = ms({ title: 'Wing concept' })
const frame = ms({ title: 'Frame jig', team: 'Chassis' })

describe('Conflicts', () => {
  it('shows the empty state when there are no conflicts', () => {
    render(<Conflicts conflicts={[]} milestones={[wing]} onShow={() => {}} />)
    expect(screen.getByText('No conflicts found.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Show on timeline/ })).toBeNull()
  })

  it('renders severity, message and the titles of involved milestones', () => {
    render(
      <Conflicts
        conflicts={[conflict({ kind: 'dependency-order', severity: 'high', message: 'Wing is due before Frame', keys: [wing.key, frame.key] })]}
        milestones={[wing, frame]}
        onShow={() => {}}
      />,
    )
    expect(screen.queryByText('No conflicts found.')).toBeNull()
    expect(screen.getByText(/high/i)).toBeTruthy()
    expect(screen.getByText(/Wing is due before Frame/)).toBeTruthy()
    expect(screen.getByText(/Wing concept/)).toBeTruthy()
    expect(screen.getByText(/Frame jig/)).toBeTruthy()
  })

  it('renders one "Show on timeline" button per conflict', () => {
    render(
      <Conflicts
        conflicts={[conflict({ keys: [wing.key] }), conflict({ keys: [frame.key], severity: 'low' })]}
        milestones={[wing, frame]}
        onShow={() => {}}
      />,
    )
    expect(screen.getAllByRole('button', { name: /Show on timeline/ })).toHaveLength(2)
  })

  it('clicking "Show on timeline" calls onShow with that conflict', () => {
    const first = conflict({ keys: [wing.key], message: 'First problem' })
    const second = conflict({ keys: [frame.key], message: 'Second problem' })
    const onShow = vi.fn()
    render(<Conflicts conflicts={[first, second]} milestones={[wing, frame]} onShow={onShow} />)
    fireEvent.click(screen.getAllByRole('button', { name: /Show on timeline/ })[1])
    expect(onShow).toHaveBeenCalledTimes(1)
    expect(onShow).toHaveBeenCalledWith(second)
  })

  it('does not crash on a key with no matching milestone', () => {
    render(<Conflicts conflicts={[conflict({ keys: ['ghost:key', wing.key], message: 'Odd one' })]} milestones={[wing]} onShow={() => {}} />)
    expect(screen.getByText(/Odd one/)).toBeTruthy()
    expect(screen.getByText(/Wing concept/)).toBeTruthy()
  })

  it('renders imported text as text, not HTML', () => {
    const evil = ms({ title: '<img src=x onerror=alert(1)>' })
    const { container } = render(
      <Conflicts conflicts={[conflict({ keys: [evil.key], message: '<b>bold</b>' })]} milestones={[evil]} onShow={() => {}} />,
    )
    expect(container.querySelector('img')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
    expect(screen.getByText(/<img src=x/)).toBeTruthy()
  })
})
