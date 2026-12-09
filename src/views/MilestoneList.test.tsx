// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MilestoneList } from './MilestoneList'
import type { Milestone } from '../domain/types'

const ms = (p: Partial<Milestone>): Milestone => ({
  key: `${p.team ?? 'Aero'}:${p.title}`, team: 'Aero', title: 'x', responsible: [], done: false, dependsOn: [],
  source: { tab: 'Aero', row: 3 }, ...p,
})

describe('MilestoneList', () => {
  const data = [
    ms({ title: 'Late', goal: '2026-11-01', responsible: ['Sixten', 'Daniel'] }),
    ms({ title: 'Early done', goal: '2026-09-01', deadline: '2026-09-10', done: true }),
    ms({ title: 'Undated' }),
  ]
  it('lists every milestone, earliest first with undated last, including done ones', () => {
    render(<MilestoneList milestones={data} today="2026-10-01" onSelect={vi.fn()} />)
    const titles = screen.getAllByRole('button').map((b) => b.textContent)
    expect(titles).toEqual(['Early done', 'Late', 'Undated'])
    expect(screen.getByText('3 milestones')).toBeTruthy()
    expect(screen.getByText('Sixten, Daniel')).toBeTruthy()
    expect(screen.getByText('Done')).toBeTruthy()
  })
  it('selects a milestone on click', () => {
    const onSelect = vi.fn()
    render(<MilestoneList milestones={data} today="2026-10-01" onSelect={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: 'Late' }))
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ title: 'Late' }))
  })
  it('says so when nothing matches', () => {
    render(<MilestoneList milestones={[]} today="2026-10-01" onSelect={vi.fn()} />)
    expect(screen.getByText('No milestones match the filters.')).toBeTruthy()
  })
})
