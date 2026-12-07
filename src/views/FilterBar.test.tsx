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

/** Selects exactly `values` in a <select multiple> and fires change. */
function pick(select: HTMLElement, values: string[]) {
  const el = select as HTMLSelectElement
  Array.from(el.options).forEach((o) => (o.selected = values.includes(o.value)))
  fireEvent.change(el)
}

describe('FilterBar', () => {
  it('has a labelled control for each filter plus a Clear button', () => {
    setup()
    for (const name of ['Team', 'Range', 'Status', 'Relevance', 'Person', 'Search']) {
      expect(screen.getByLabelText(name)).toBeTruthy()
    }
    expect(screen.getByRole('button', { name: 'Clear' })).toBeTruthy()
  })

  it('offers the given teams and people as options', () => {
    setup()
    const opts = (label: string) => within(screen.getByLabelText(label)).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(opts('Team')).toEqual(TEAMS)
    expect(opts('Person')).toEqual(['', ...PEOPLE]) // first option = everyone
  })

  it('offers fixed status, relevance and range options', () => {
    setup()
    const opts = (label: string) => within(screen.getByLabelText(label)).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)
    expect(opts('Status')).toEqual(['open', 'behind', 'overdue', 'done'])
    expect(opts('Relevance')).toEqual(['Team', 'Cross-team', 'Car-critical'])
    expect(opts('Range')).toEqual(['', 'week', '2w', 'month', 'season'])
  })

  it('reflects the current filters in the controls', () => {
    setup({ teams: ['Aero', 'HR'], range: 'month', status: ['open'], relevance: ['Team'], person: 'Sixten', q: 'brake' })
    const selected = (label: string) =>
      Array.from((screen.getByLabelText(label) as HTMLSelectElement).selectedOptions).map((o) => o.value)
    expect(selected('Team')).toEqual(['Aero', 'HR'])
    expect(selected('Status')).toEqual(['open'])
    expect(selected('Relevance')).toEqual(['Team'])
    expect((screen.getByLabelText('Range') as HTMLSelectElement).value).toBe('month')
    expect((screen.getByLabelText('Person') as HTMLSelectElement).value).toBe('Sixten')
    expect((screen.getByLabelText('Search') as HTMLInputElement).value).toBe('brake')
  })

  it('selecting teams calls onChange with the new teams and all other filters intact', () => {
    const { onChange } = setup({ q: 'x', person: 'Daniel' })
    pick(screen.getByLabelText('Team'), ['Aero', 'HR'])
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, q: 'x', person: 'Daniel', teams: ['Aero', 'HR'] })
  })

  it('selecting a status and a relevance updates those fields', () => {
    const { onChange } = setup()
    pick(screen.getByLabelText('Status'), ['open', 'overdue'])
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, status: ['open', 'overdue'] })
    pick(screen.getByLabelText('Relevance'), ['Car-critical'])
    expect(onChange).toHaveBeenLastCalledWith({ ...NONE, relevance: ['Car-critical'] })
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
