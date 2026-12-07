import {
  addDays,
  differenceInCalendarDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  format,
  getISOWeek,
  parseISO,
} from 'date-fns'
import type { Milestone } from './types'

export type Preset = '2weeks' | 'month' | 'quarter' | 'season'
export const PX_PER_DAY: Record<Preset, number> = { '2weeks': 60, month: 24, quarter: 9, season: 4 }

export const clampPpd = (n: number): number => Math.min(80, Math.max(2, n))

/** The preset whose scale equals ppd exactly, if any. */
export function presetFor(ppd: number): Preset | undefined {
  return (Object.keys(PX_PER_DAY) as Preset[]).find((p) => PX_PER_DAY[p] === ppd)
}

/** done = green, overdue = red (past hard deadline), behind = yellow (past goal), open = gray. */
export type Status = 'done' | 'overdue' | 'behind' | 'open'

const ISO = 'yyyy-MM-dd'
const iso = (d: Date) => format(d, ISO)

export function milestoneStatus(m: Pick<Milestone, 'done' | 'goal' | 'deadline'>, today: string): Status {
  if (m.done) return 'done'
  if (m.deadline && m.deadline < today) return 'overdue'
  if (m.goal && m.goal < today) return 'behind'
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

type Range = { start: string; end: string }
const interval = (r: Range) => ({ start: parseISO(r.start), end: parseISO(r.end) })

/** First of each month intersecting the range (the first one may lie before the start). */
export function monthCells(range: Range): { date: string; label: string }[] {
  return eachMonthOfInterval(interval(range)).map((d) => ({ date: iso(d), label: format(d, 'MMM yyyy') }))
}

/** Mondays inside the range with their ISO week number. */
export function weekCells(range: Range): { date: string; week: number }[] {
  const { start, end } = interval(range)
  return eachWeekOfInterval({ start, end }, { weekStartsOn: 1 })
    .filter((d) => d >= start)
    .map((d) => ({ date: iso(d), week: getISOWeek(d) }))
}

/** Every Saturday in the range; the view shades Saturday and Sunday. */
export function weekendDays(range: Range): string[] {
  return eachDayOfInterval(interval(range)).filter((d) => d.getDay() === 6).map(iso)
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
