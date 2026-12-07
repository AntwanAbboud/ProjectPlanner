// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Changes } from './Changes'
import type { Change } from '../domain/diff'

const C: Change[] = [
  { kind: 'goal', key: 'a', team: 'Aero', title: 'Wing', from: '2026-10-01', to: '2026-10-15', days: 14 },
  { kind: 'done', key: 'b', team: 'HR', title: 'Hire' },
  { kind: 'removed', key: 'c', team: 'HR', title: 'Old', from: '2026-09-01' },
]

describe('Changes', () => {
  it('explains when there is no earlier snapshot', () => {
    render(<Changes changes={null} onShow={vi.fn()} />)
    expect(screen.getByText(/No earlier snapshot yet/)).toBeTruthy()
  })
  it('says so when nothing changed', () => {
    render(<Changes changes={[]} since="2026-11-29" onShow={vi.fn()} />)
    expect(screen.getByText('No changes since 2026-11-29.')).toBeTruthy()
  })
  it('lists each change with its kind and the signed slip, and links all but removed ones to the timeline', () => {
    const onShow = vi.fn()
    render(<Changes changes={C} since="2026-11-29" onShow={onShow} />)
    expect(screen.getByText('3 changes since 2026-11-29')).toBeTruthy()
    expect(screen.getByText('Goal moved')).toBeTruthy()
    expect(screen.getByText(/\+14 d/)).toBeTruthy()
    expect(screen.getByText('Newly done')).toBeTruthy()
    const buttons = screen.getAllByRole('button', { name: 'Show on timeline' })
    expect(buttons).toHaveLength(2)
    fireEvent.click(buttons[0])
    expect(onShow).toHaveBeenCalledWith('a')
  })
})
