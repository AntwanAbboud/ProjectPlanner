// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import App from './App'

const HEADER = 'Milestone,Goal (dd/mm/yy),Deadline (dd/mm/yy),Responsible,Done?,Done date,Days left,Comment'
const HINT = "Upload one or more 'Milestones ER27 - <team>.csv' exports."

function csvFile(team: string, rows: string[]): File {
  const csv = [`${team},,,,,,,`, HEADER, ...rows].join('\n')
  return new File([csv], `Milestones ER27 - ${team}.csv`, { type: 'text/csv' })
}

describe('App', () => {
  it('renders the "Milestone Planner" heading', () => {
    render(<App />)
    const heading = screen.getByRole('heading', { name: 'Milestone Planner' })
    expect(heading).toBeTruthy()
  })

  it('shows the upload hint before any import', () => {
    render(<App />)
    expect(screen.getByText(HINT)).toBeTruthy()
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
})
