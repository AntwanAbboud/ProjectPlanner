// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { ImportSummary } from './ImportSummary'
import type { ImportResult, ImportWarning, Milestone } from '../domain/types'

let n = 0
function ms(team: string, title = `M${++n}`): Milestone {
  return {
    key: `${team}:${title}`,
    team,
    title,
    responsible: [],
    done: false,
    dependsOn: [],
    source: { tab: team, row: 3 },
  }
}

function result(milestones: Milestone[], warnings: ImportWarning[] = []): ImportResult {
  return { milestones, warnings }
}

/** [first cell, second cell] of every table row that has a numeric count. */
function countRows(): string[][] {
  const table = screen.getByRole('table')
  return within(table)
    .getAllByRole('row')
    .map((r) => Array.from(r.querySelectorAll('td, th')).map((c) => c.textContent?.trim() ?? ''))
    .filter((cells) => /^\d+$/.test(cells[1] ?? ''))
    .map((cells) => cells.slice(0, 2))
}

describe('ImportSummary', () => {
  it('renders the "Import summary" heading', () => {
    render(<ImportSummary result={result([ms('Aero')])} />)
    expect(screen.getByRole('heading', { name: 'Import summary' })).toBeTruthy()
  })

  it('shows per-team counts in first-seen order and a total', () => {
    const r = result([ms('Chassis'), ms('Aero'), ms('Chassis'), ms('HR'), ms('Aero'), ms('Chassis')])
    render(<ImportSummary result={r} />)
    expect(countRows()).toEqual([
      ['Chassis', '3'],
      ['Aero', '2'],
      ['HR', '1'],
      ['Total', '6'],
    ])
  })

  it('lists warnings as "<tab> row <row>: <message>"', () => {
    const r = result(
      [ms('Aero')],
      [
        { tab: 'Aero', row: 5, message: 'Unreadable goal "soon"' },
        { tab: 'Chassis', row: 0, message: 'No "Milestone" header found; tab skipped' },
      ],
    )
    render(<ImportSummary result={r} />)
    expect(screen.getByRole('heading', { name: 'Warnings (2)' })).toBeTruthy()
    const items = within(screen.getByRole('list'))
      .getAllByRole('listitem')
      .map((li) => li.textContent)
    expect(items).toEqual([
      'Aero row 5: Unreadable goal "soon"',
      'Chassis row 0: No "Milestone" header found; tab skipped',
    ])
  })

  it('has no warnings section when there are no warnings', () => {
    render(<ImportSummary result={result([ms('Aero')])} />)
    expect(screen.queryByRole('heading', { name: /Warnings/ })).toBeNull()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('renders imported text literally, never as HTML', () => {
    const r = result(
      [ms('<b>x</b>', '<b>x</b>')],
      [{ tab: '<b>x</b>', row: 3, message: 'Unreadable goal "<b>x</b>"' }],
    )
    const { container } = render(<ImportSummary result={r} />)
    expect(container.querySelector('b')).toBeNull()
    expect(countRows()[0]).toEqual(['<b>x</b>', '1'])
    expect(screen.getByRole('listitem').textContent).toBe('<b>x</b> row 3: Unreadable goal "<b>x</b>"')
  })
})
