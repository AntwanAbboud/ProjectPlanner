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

  it('shows timeline items after upload; clicking one opens the detail panel, Close hides it', async () => {
    render(<App />)
    const aero = csvFile('Aero', [
      'Aero kickoff,26/09/2026,30/09/2026,Daniel,FALSE,,,',
      'Wing concept,1/10/2026,15/10/2026,"Daniel, Sixten",FALSE,,,',
    ])
    fireEvent.change(screen.getByLabelText('Import CSV files'), { target: { files: [aero] } })

    const kickoff = await screen.findByRole('button', { name: 'Aero kickoff' })
    expect(screen.getByRole('button', { name: 'Wing concept' })).toBeTruthy()
    expect(screen.queryByRole('complementary')).toBeNull()

    fireEvent.click(kickoff)
    const panel = screen.getByRole('complementary')
    expect(within(panel).getByRole('heading', { level: 2, name: 'Aero kickoff' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Aero kickoff' }).getAttribute('aria-pressed')).toBe('true')

    fireEvent.click(within(panel).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('complementary')).toBeNull()
  })

  it('clicking the selected timeline item again closes the detail panel', async () => {
    render(<App />)
    fireEvent.change(screen.getByLabelText('Import CSV files'), {
      target: { files: [csvFile('Aero', ['Aero kickoff,26/09/2026,30/09/2026,Daniel,FALSE,,,'])] },
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Aero kickoff' }))
    expect(screen.getByRole('complementary')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Aero kickoff' }))
    expect(screen.queryByRole('complementary')).toBeNull()
  })
})
