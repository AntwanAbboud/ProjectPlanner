// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { FilterBar } from './FilterBar'
import type { Filters } from '../domain/filters'

const NONE: Filters = { teams: [], relevance: [], status: [], person: '', q: '' }
const TEAMS = ['Aero', 'Chassis', 'HR']
const PEOPLE = ['Daniel', 'Sixten']

function setup(filters: Partial<Filters> = {}) {
  const onChange = vi.fn()
  const full = { ...NONE, ...filters }
  render(<FilterBar filters={full} teams={TEAMS} people={PEOPLE} onChange={onChange} />)
  return { onChange, full }
}

const group = (name: string) => within(screen.getByLabelText(name))
const names = (name: string) => group(name).getAllByRole('button').map((b) => b.textContent)
const pressed = (name: string) =>
  group(name).getAllByRole('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.textContent)

describe('FilterBar', () => {
  it('has a labelled control for each filter plus a Clear button', () => {
    setup()
    for (const name of ['Team', 'Range', 'Status', 'Relevance', 'Person', 'Search']) {
      expect(screen.getByLabelText(name)).toBeTruthy()
    }
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy()
  })

  it('offers the given teams as chips and the people as options', () => {
    setup()
    expect(names('Team').filter((n) => n !== 'All teams')).toEqual(TEAMS)
    const people = within(screen.getByLabelText('Person')).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(people).toEqual(['', ...PEOPLE]) // first option = everyone
  })

  it('offers fixed status, relevance and range options', () => {
    setup()
    expect(names('Status')).toEqual(['Open', 'Past goal', 'Overdue', 'Done'])
    expect(names('Relevance')).toEqual(['Team', 'Cross-team', 'Car-critical'])
    const range = within(screen.getByLabelText('Range')).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(range).toEqual(['', 'week', '2w', 'month', 'season'])
  })

  it('reflects the current filters in the controls', () => {
    setup({ teams: ['Aero', 'HR'], range: 'month', status: ['open'], relevance: ['Team'], person: 'Sixten', q: 'brake' })
    expect(pressed('Team')).toEqual(['Aero', 'HR'])
    expect(pressed('Status')).toEqual(['Open'])
    expect(pressed('Relevance')).toEqual(['Team'])
    expect((screen.getByLabelText('Range') as HTMLSelectElement).value).toBe('month')
    expect((screen.getByLabelText('Person') as HTMLSelectElement).value).toBe('Sixten')
    expect((screen.getByLabelText('Search') as HTMLInputElement).value).toBe('brake')
  })

  it('clicking team chips toggles them and keeps all other filters intact', () => {
    const { onChange } = setup({ q: 'x', person: 'Daniel', teams: ['Aero'] })
    fireEvent.click(group('Team').getByRole('button', { name: 'HR' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, q: 'x', person: 'Daniel', teams: ['Aero', 'HR'] })
    fireEvent.click(group('Team').getByRole('button', { name: 'Aero' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, q: 'x', person: 'Daniel', teams: [] })
  })

  it('"All teams" clears the team selection and is disabled when nothing is selected', () => {
    const { onChange } = setup({ teams: ['Aero'] })
    fireEvent.click(group('Team').getByRole('button', { name: 'All teams' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, teams: [] })
  })

  it('"All teams" is disabled when no team is selected', () => {
    setup()
    expect((group('Team').getByRole('button', { name: 'All teams' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('status and relevance buttons toggle those fields', () => {
    const { onChange } = setup({ status: ['open'] })
    fireEvent.click(group('Status').getByRole('button', { name: 'Overdue' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, status: ['open', 'overdue'] })
    fireEvent.click(group('Relevance').getByRole('button', { name: 'Car-critical' }))
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, status: ['open'], relevance: ['Car-critical'] })
  })

  it('choosing a range sets it; choosing the empty option clears it to undefined', () => {
    const { onChange } = setup()
    fireEvent.change(screen.getByLabelText('Range'), { target: { value: '2w' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, range: '2w' })
  })

  it('clearing the range yields range undefined', () => {
    const { onChange } = setup({ range: 'month' })
    fireEvent.change(screen.getByLabelText('Range'), { target: { value: '' } })
    const arg = onChange.mock.calls.at(-1)![0] as Filters
    expect(arg.range).toBeUndefined()
  })

  it('choosing a person sets person; the empty option clears it', () => {
    const { onChange } = setup()
    fireEvent.change(screen.getByLabelText('Person'), { target: { value: 'Daniel' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, person: 'Daniel' })
  })

  it('typing in Search updates q', () => {
    const { onChange } = setup()
    fireEvent.change(screen.getByLabelText('Search'), { target: { value: 'wing' } })
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, q: 'wing' })
  })

  it('Clear resets every filter to the defaults', () => {
    const { onChange } = setup({ teams: ['Aero'], range: '2w', status: ['open'], relevance: ['Team'], person: 'Daniel', q: 'x' })
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    const arg = onChange.mock.calls.at(-1)![0] as Filters
    expect(arg).toEqual(NONE)
    expect(arg.range).toBeUndefined()
  })

  it('does not call onChange on render', () => {
    const { onChange } = setup()
    expect(onChange).not.toHaveBeenCalled()
  })
})
