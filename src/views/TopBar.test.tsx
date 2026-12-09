// @vitest-environment jsdom
import { afterEach, describe, it, expect, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { TopBar } from './TopBar'

afterEach(cleanup)

const NOW = new Date('2026-12-04T12:00:00.000Z')
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString()
const MIN = 60_000
const HOUR = 60 * MIN

type Props = Parameters<typeof TopBar>[0]
function setup(p: Partial<Props> = {}) {
  const handlers = { onView: vi.fn(), onRefresh: vi.fn(), onFiles: vi.fn() }
  render(<TopBar view="timeline" conflictCount={0} hasData={true} now={NOW} canRefresh={false} {...handlers} {...p} />)
  return handlers
}

describe('TopBar', () => {
  it('shows the title', () => {
    setup()
    expect(screen.getByText('ER27 Milestones')).toBeTruthy()
  })

  describe('tabs', () => {
    it('renders Timeline, All milestones, Upcoming, Conflicts (N) and Changes as tabs', () => {
      setup({ conflictCount: 2 })
      expect(screen.getAllByRole('tab').map((t) => t.textContent?.trim())).toEqual(['Timeline', 'All milestones', 'Upcoming', 'Conflicts (2)', 'Changes'])
    })

    it('shows Conflicts (0) when there are none', () => {
      setup({ conflictCount: 0 })
      expect(screen.getByRole('tab', { name: 'Conflicts (0)' })).toBeTruthy()
    })

    it.each([
      ['timeline', 'Timeline'],
      ['upcoming', 'Upcoming'],
      ['conflicts', 'Conflicts (1)'],
    ] as const)('marks only the %s tab as selected', (view, name) => {
      setup({ view, conflictCount: 1 })
      const selected = screen.getAllByRole('tab').filter((t) => t.getAttribute('aria-selected') === 'true')
      expect(selected).toHaveLength(1)
      expect(selected[0].textContent?.trim()).toBe(name)
    })

    it('clicking a tab calls onView with that view', () => {
      const { onView } = setup({ conflictCount: 1 })
      fireEvent.click(screen.getByRole('tab', { name: 'Upcoming' }))
      expect(onView).toHaveBeenLastCalledWith('upcoming')
      fireEvent.click(screen.getByRole('tab', { name: 'Conflicts (1)' }))
      expect(onView).toHaveBeenLastCalledWith('conflicts')
      fireEvent.click(screen.getByRole('tab', { name: 'Timeline' }))
      expect(onView).toHaveBeenLastCalledWith('timeline')
    })
  })

  describe('freshness', () => {
    it('shows "Updated <distance> ago" when fetchedAt is set', () => {
      setup({ fetchedAt: ago(12 * MIN) })
      expect(screen.getByText('Updated 12 minutes ago')).toBeTruthy()
    })

    it('is not stale within 8 days', () => {
      setup({ fetchedAt: ago(7 * 24 * HOUR) })
      expect(screen.getByText(/^Updated /).getAttribute('data-stale')).not.toBe('true')
    })

    it('is stale (data-stale="true") when older than 8 days', () => {
      setup({ fetchedAt: ago(9 * 24 * HOUR) })
      const el = screen.getByText(/^Updated /)
      expect(el.getAttribute('data-stale')).toBe('true')
      expect(el.textContent).toBe('Updated 9 days ago')
    })

    it('shows "Imported from files" when there is data but no fetchedAt', () => {
      setup({ hasData: true, fetchedAt: undefined })
      expect(screen.getByText('Imported from files')).toBeTruthy()
      expect(screen.queryByText(/^Updated /)).toBeNull()
    })

    it('shows no freshness text when there is no data', () => {
      setup({ hasData: false, fetchedAt: undefined })
      expect(screen.queryByText(/^Updated /)).toBeNull()
      expect(screen.queryByText('Imported from files')).toBeNull()
    })
  })

  describe('actions', () => {
    it('shows "Refresh from sheet" only when canRefresh, and it calls onRefresh', () => {
      const { onRefresh } = setup({ canRefresh: true })
      fireEvent.click(screen.getByRole('button', { name: 'Refresh from sheet' }))
      expect(onRefresh).toHaveBeenCalledTimes(1)
    })

    it('hides "Refresh from sheet" when canRefresh is false', () => {
      setup({ canRefresh: false })
      expect(screen.queryByRole('button', { name: 'Refresh from sheet' })).toBeNull()
    })

    it('has a multi-file CSV input labelled "Import CSV files" that calls onFiles', () => {
      const { onFiles } = setup()
      const input = screen.getByLabelText('Import CSV files') as HTMLInputElement
      expect(input.type).toBe('file')
      expect(input.multiple).toBe(true)
      expect(input.accept).toBe('.csv')
      fireEvent.change(input, { target: { files: [new File(['x'], 'a.csv')] } })
      expect(onFiles).toHaveBeenCalledTimes(1)
    })
  })
})
