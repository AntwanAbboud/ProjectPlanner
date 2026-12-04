// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { DetailPanel } from './DetailPanel'
import type { Milestone } from '../domain/types'

const TODAY = '2026-10-01'

function ms(p: Partial<Milestone> = {}): Milestone {
  return {
    key: 'Aero:Wing concept',
    team: 'Aero',
    title: 'Wing concept',
    responsible: [],
    done: false,
    dependsOn: [],
    source: { tab: 'Aero', row: 5 },
    ...p,
  }
}

/** dt text → dd text of the panel's <dl>. */
function fields(): Record<string, string> {
  const dl = screen.getByRole('complementary').querySelector('dl')!
  const out: Record<string, string> = {}
  for (const dt of Array.from(dl.querySelectorAll('dt'))) {
    out[dt.textContent!.trim()] = dt.nextElementSibling?.textContent?.trim() ?? ''
  }
  return out
}

describe('DetailPanel', () => {
  it('shows the title as heading and all fields', () => {
    const m = ms({
      goal: '2026-09-26',
      deadline: '2026-09-30',
      responsible: ['Daniel', 'Sixten'],
      done: true,
      doneDate: '2026-09-29',
      comment: 'Wind tunnel booked',
    })
    render(<DetailPanel milestone={m} today={TODAY} onClose={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2, name: 'Wing concept' })).toBeTruthy()
    expect(fields()).toMatchObject({
      Team: 'Aero',
      Goal: '26 Sep 2026',
      Deadline: '30 Sep 2026',
      Responsible: 'Daniel, Sixten',
      'Done date': '29 Sep 2026',
      Comment: 'Wind tunnel booked',
      Source: 'Aero row 5',
    })
    expect(fields().Status).toMatch(/^done$/i)
  })

  it('shows "–" for missing values and the computed status', () => {
    render(<DetailPanel milestone={ms({ deadline: '2026-09-20' })} today={TODAY} onClose={vi.fn()} />)
    const f = fields()
    expect(f).toMatchObject({ Goal: '–', Responsible: '–', 'Done date': '–', Comment: '–' })
    expect(f.Status).toMatch(/^overdue$/i)
  })

  it('calls onClose when Close is clicked', () => {
    const onClose = vi.fn()
    render(<DetailPanel milestone={ms()} today={TODAY} onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('renders imported text literally, never as HTML', () => {
    const x = '<b>x</b>'
    const m = ms({ team: x, title: x, responsible: [x], comment: x, source: { tab: x, row: 3 } })
    const { container } = render(<DetailPanel milestone={m} today={TODAY} onClose={vi.fn()} />)
    expect(container.querySelector('b')).toBeNull()
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe(x)
    expect(fields()).toMatchObject({ Team: x, Responsible: x, Comment: x, Source: `${x} row 3` })
  })
})
