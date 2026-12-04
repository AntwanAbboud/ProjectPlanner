// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NavProvider, useNav } from './nav'
import { parseHash } from '../domain/filters'

const DEFAULTS = parseHash('')

function Probe() {
  const { view, filters, go } = useNav()
  return (
    <div>
      <span data-testid="view">{view}</span>
      <span data-testid="filters">{JSON.stringify(filters)}</span>
      <button onClick={() => go('upcoming', { ...filters, teams: ['Aero'] })}>push</button>
      <button onClick={() => go('conflicts', { ...filters, q: 'x' }, { replace: true })}>replace</button>
    </div>
  )
}

const renderNav = () =>
  render(
    <NavProvider>
      <Probe />
    </NavProvider>,
  )
const view = () => screen.getByTestId('view').textContent
const filters = () => JSON.parse(screen.getByTestId('filters').textContent ?? '{}')

beforeEach(() => {
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
})
afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
})

describe('NavProvider / useNav', () => {
  it('starts from the defaults when the hash is empty', () => {
    renderNav()
    expect(view()).toBe('timeline')
    expect(filters()).toEqual(DEFAULTS.filters)
  })

  it('reads the initial state from the hash', () => {
    window.location.hash = '#view=upcoming&team=Aero,HR&range=week&who=Daniel'
    renderNav()
    expect(view()).toBe('upcoming')
    expect(filters()).toEqual({ ...DEFAULTS.filters, teams: ['Aero', 'HR'], range: 'week', person: 'Daniel' })
  })

  it('falls back to the defaults for a junk hash', () => {
    window.location.hash = '#view=bogus&range=x&status=weird&%'
    renderNav()
    expect(view()).toBe('timeline')
    expect(filters()).toEqual(DEFAULTS.filters)
  })

  it('go() updates consumers and writes the hash with toHash', () => {
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: 'push' }))
    expect(view()).toBe('upcoming')
    expect(filters().teams).toEqual(['Aero'])
    expect(window.location.hash).toBe('#view=upcoming&team=Aero')
  })

  it('go() pushes a new history entry by default', () => {
    renderNav()
    const before = window.history.length
    fireEvent.click(screen.getByRole('button', { name: 'push' }))
    expect(window.history.length).toBe(before + 1)
  })

  it('go() with replace: true does not add a history entry', () => {
    renderNav()
    const before = window.history.length
    fireEvent.click(screen.getByRole('button', { name: 'replace' }))
    expect(window.history.length).toBe(before)
    expect(view()).toBe('conflicts')
    expect(filters().q).toBe('x')
    expect(window.location.hash).toBe('#view=conflicts&q=x')
  })

  it('updates consumers on hashchange (pasted link)', async () => {
    renderNav()
    act(() => {
      window.location.hash = '#view=conflicts&team=Chassis'
    })
    await waitFor(() => expect(view()).toBe('conflicts'))
    expect(filters().teams).toEqual(['Chassis'])
  })

  it('follows back navigation after go()', async () => {
    renderNav()
    fireEvent.click(screen.getByRole('button', { name: 'push' }))
    expect(view()).toBe('upcoming')
    act(() => {
      window.history.back()
    })
    await waitFor(() => expect(view()).toBe('timeline'))
    expect(filters()).toEqual(DEFAULTS.filters)
  })
})
