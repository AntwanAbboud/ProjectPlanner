import {
  addDays,
  differenceInCalendarDays,
  eachMonthOfInterval,
  eachWeekOfInterval,
  format,
  parseISO,
} from 'date-fns'
import type { Milestone } from './types'

export type Zoom = 'week' | 'month' | 'season'
export const PX_PER_DAY: Record<Zoom, number> = { week: 40, month: 12, season: 4 }

export type Status = 'done' | 'overdue' | 'open'

const ISO = 'yyyy-MM-dd'
const iso = (d: Date) => format(d, ISO)

export function milestoneStatus(m: Milestone, today: string): Status {
  if (m.done) return 'done'
  if (m.deadline && m.deadline < today) return 'overdue'
  return 'open'
}

/** YYYY-MM-DD strings compare correctly as strings. */
export function milestoneSpan(m: Milestone): { start: string; end: string } | undefined {
  const dates = [m.goal, m.deadline].filter((d): d is string => !!d).sort()
  return dates.length ? { start: dates[0], end: dates[dates.length - 1] } : undefined
}

export function timeRange(milestones: Milestone[], today: string): { start: string; end: string } {
  let start = today
  let end = today
  for (const m of milestones) {
    const s = milestoneSpan(m)
    if (!s) continue
    if (s.start < start) start = s.start
    if (s.end > end) end = s.end
  }
  return { start: iso(addDays(parseISO(start), -7)), end: iso(addDays(parseISO(end), 7)) }
}

export function dayOffset(date: string, start: string): number {
  return differenceInCalendarDays(parseISO(date), parseISO(start))
}

export function ticks(range: { start: string; end: string }, zoom: Zoom): { date: string; label: string }[] {
  const interval = { start: parseISO(range.start), end: parseISO(range.end) }
  const dates =
    zoom === 'season' ? eachMonthOfInterval(interval) : eachWeekOfInterval(interval, { weekStartsOn: 1 })
  const label = zoom === 'season' ? 'MMM yyyy' : 'd MMM'
  return dates.filter((d) => d >= interval.start).map((d) => ({ date: iso(d), label: format(d, label) }))
}

export function groupByTeam(milestones: Milestone[]): { team: string; milestones: Milestone[] }[] {
  const groups = new Map<string, Milestone[]>()
  for (const m of milestones) {
    const list = groups.get(m.team)
    if (list) list.push(m)
    else groups.set(m.team, [m])
  }
  return [...groups].map(([team, ms]) => ({ team, milestones: ms }))
}

export function formatDate(date: string): string {
  return format(parseISO(date), 'd MMM yyyy')
}
