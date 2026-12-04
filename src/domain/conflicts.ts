import { format, parseISO, startOfWeek } from 'date-fns'
import type { Milestone } from './types'

export type Severity = 'high' | 'medium' | 'low'
export type ConflictKind = 'goal-after-deadline' | 'overdue' | 'dependency-order' | 'crowded-week' | 'overloaded-person'
export type Conflict = { id: string; kind: ConflictKind; severity: Severity; keys: string[]; message: string; date?: string }
export type ConflictOptions = { maxCrossTeamPerWeek?: number; maxPerPersonPerWeek?: number }

const weekStartOf = (date: string) => format(startOfWeek(parseISO(date), { weekStartsOn: 1 }), 'yyyy-MM-dd')
const RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 }

function groupBy<T>(items: T[], keyOf: (x: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>()
  for (const x of items) {
    const k = keyOf(x)
    groups.set(k, [...(groups.get(k) ?? []), x])
  }
  return groups
}

export function detectConflicts(ms: Milestone[], today: string, opts: ConflictOptions = {}): Conflict[] {
  const maxCross = opts.maxCrossTeamPerWeek ?? 3
  const maxPerson = opts.maxPerPersonPerWeek ?? 3
  const out: Conflict[] = []
  const open = ms.filter((m) => !m.done)
  const byKey = new Map(ms.map((m) => [m.key, m]))

  for (const m of open) {
    if (m.goal && m.deadline && m.goal > m.deadline) {
      out.push({
        id: `goal-after-deadline:${m.key}`,
        kind: 'goal-after-deadline',
        severity: 'medium',
        keys: [m.key],
        message: `Goal (${m.goal}) is after the deadline (${m.deadline}).`,
      })
    }
    if (m.deadline && m.deadline < today) {
      out.push({
        id: `overdue:${m.key}`,
        kind: 'overdue',
        severity: m.relevance === 'Car-critical' || m.relevance === 'Cross-team' ? 'high' : 'medium',
        keys: [m.key],
        message: `Overdue since ${m.deadline}.`,
        date: m.deadline,
      })
    }
    for (const depKey of m.dependsOn) {
      const b = byKey.get(depKey)
      if (!b || b.done) continue
      const early = (x?: string, y?: string) => !!x && !!y && x < y
      if (early(m.deadline, b.deadline) || early(m.goal, b.goal)) {
        out.push({
          id: `dependency-order:${m.key}>${b.key}`,
          kind: 'dependency-order',
          severity: 'high',
          keys: [m.key, b.key],
          message: `Due before the milestone it depends on (${b.team}).`,
        })
      }
    }
  }

  const dated = open
    .map((m) => ({ m, date: m.deadline ?? m.goal }))
    .filter((x): x is { m: Milestone; date: string } => !!x.date && weekStartOf(x.date) >= weekStartOf(today))
    .map((x) => ({ m: x.m, week: weekStartOf(x.date) }))

  const crossTeam = dated.filter((x) => x.m.relevance === 'Cross-team' || x.m.relevance === 'Car-critical')
  for (const [week, items] of groupBy(crossTeam, (x) => x.week)) {
    if (items.length <= maxCross) continue
    out.push({
      id: `crowded-week:${week}`,
      kind: 'crowded-week',
      severity: 'medium',
      keys: items.map((x) => x.m.key),
      message: `${items.length} cross-team or car-critical milestones are due in the week of ${week}.`,
      date: week,
    })
  }

  const perPerson = dated.flatMap((x) => x.m.responsible.map((person) => ({ ...x, person })))
  for (const [id, items] of groupBy(perPerson, (x) => `${x.person}\n${x.week}`)) {
    if (items.length <= maxPerson) continue
    const { person, week } = items[0]
    out.push({
      id: `overloaded-person:${id.replace('\n', '@')}`,
      kind: 'overloaded-person',
      severity: 'low',
      keys: items.map((x) => x.m.key),
      message: `${person} has ${items.length} milestones due in the week of ${week}.`,
      date: week,
    })
  }

  return out.sort(
    (a, b) => RANK[a.severity] - RANK[b.severity] || (a.date ?? '').localeCompare(b.date ?? '') || a.id.localeCompare(b.id),
  )
}
