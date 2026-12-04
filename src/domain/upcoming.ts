import { addDays, format, parseISO, startOfWeek } from 'date-fns'
import type { Milestone } from './types'

const iso = (d: Date) => format(d, 'yyyy-MM-dd')
const weekStartOf = (date: string) => iso(startOfWeek(parseISO(date), { weekStartsOn: 1 }))

/** Open milestones due from today through the end of the `weeks`-th Monday-start week, grouped by week. */
export function upcomingByWeek(ms: Milestone[], today: string, weeks: number): { weekStart: string; milestones: Milestone[] }[] {
  const end = iso(addDays(parseISO(weekStartOf(today)), weeks * 7 - 1))
  const groups = new Map<string, Milestone[]>()
  const due = ms
    .map((m) => ({ m, date: m.deadline ?? m.goal }))
    .filter((x): x is { m: Milestone; date: string } => !x.m.done && !!x.date && x.date >= today && x.date <= end)
    .sort((a, b) => a.date.localeCompare(b.date))
  for (const { m, date } of due) {
    const w = weekStartOf(date)
    groups.set(w, [...(groups.get(w) ?? []), m])
  }
  return [...groups].map(([weekStart, milestones]) => ({ weekStart, milestones }))
}
