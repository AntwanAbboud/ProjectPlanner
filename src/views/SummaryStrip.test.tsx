// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { SummaryStrip } from './SummaryStrip'
import type { Summary } from '../domain/summary'

afterEach(cleanup)

const SUMMARY: Summary = { dueThisWeek: 7, overdue: 2, pastGoal: 4, conflicts: 3, moved: null }

function setup(summary: Summary = SUMMARY) {
  const onPick = vi.fn()
  render(<SummaryStrip summary={summary} onPick={onPick} />)
  return onPick
}

describe('SummaryStrip', () => {
  it('renders five button tiles with accessible names "N <label>"', () => {
    setup()
    expect(screen.getAllByRole('button')).toHaveLength(5)
    expect(screen.getByRole('button', { name: '7 due this week' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '3 conflicts' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '2 overdue' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '4 past goal' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /moved since last import/ })).toBeTruthy()
  })

  it('shows the numbers in the tiles', () => {
    setup()
    expect(screen.getByRole('button', { name: '7 due this week' }).textContent).toContain('7')
    expect(screen.getByRole('button', { name: '3 conflicts' }).textContent).toContain('3')
    expect(screen.getByRole('button', { name: '2 overdue' }).textContent).toContain('2')
  })

  it('the moved tile is disabled, shows "–" and explains why in its title', () => {
    setup()
    const moved = screen.getByRole('button', { name: /moved since last import/ }) as HTMLButtonElement
    expect(moved.disabled).toBe(true)
    expect(moved.textContent).toContain('–')
    expect(moved.getAttribute('title')).toBe('Available once there is an earlier snapshot')
  })

  it('the moved tile shows the count and opens the changes view once a baseline exists', () => {
    const onPick = setup({ ...SUMMARY, moved: 5 })
    const moved = screen.getByRole('button', { name: '5 moved since last import' }) as HTMLButtonElement
    expect(moved.disabled).toBe(false)
    fireEvent.click(moved)
    expect(onPick).toHaveBeenCalledWith('moved')
  })

  it('the other tiles are enabled', () => {
    setup()
    for (const name of ['7 due this week', '3 conflicts', '2 overdue', '4 past goal']) {
      expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(false)
    }
  })

  it('onPick receives the tile id for each clickable tile', () => {
    const onPick = setup()
    fireEvent.click(screen.getByRole('button', { name: '7 due this week' }))
    expect(onPick).toHaveBeenLastCalledWith('due')
    fireEvent.click(screen.getByRole('button', { name: '2 overdue' }))
    expect(onPick).toHaveBeenLastCalledWith('overdue')
    fireEvent.click(screen.getByRole('button', { name: '4 past goal' }))
    expect(onPick).toHaveBeenLastCalledWith('pastGoal')
    fireEvent.click(screen.getByRole('button', { name: '3 conflicts' }))
    expect(onPick).toHaveBeenLastCalledWith('conflicts')
    expect(onPick).toHaveBeenCalledTimes(4)
  })

  it('clicking the disabled moved tile does not call onPick', () => {
    const onPick = setup()
    fireEvent.click(screen.getByRole('button', { name: /moved since last import/ }))
    expect(onPick).not.toHaveBeenCalled()
  })

  it('shows zeros as "0 ..." and keeps the tiles clickable', () => {
    const onPick = setup({ dueThisWeek: 0, overdue: 0, pastGoal: 0, conflicts: 0, moved: null })
    expect(screen.getByRole('button', { name: '0 due this week' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '0 conflicts' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '0 overdue' }))
    expect(onPick).toHaveBeenCalledWith('overdue')
  })
})
