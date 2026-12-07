import { differenceInCalendarDays, parseISO } from 'date-fns'
import type { Milestone } from './types'

export type ChangeKind = 'goal' | 'deadline' | 'done' | 'added' | 'removed'
export type Change = {
  kind: ChangeKind
  key: string
  team: string
  title: string
  from?: string
  to?: string
  /** Days later (+) or earlier (-); only for goal/deadline moves where both dates exist. */
  days?: number
}

const ORDER: Record<ChangeKind, number> = { goal: 0, deadline: 0, done: 1, added: 2, removed: 3 }

function moved(kind: 'goal' | 'deadline', a: Milestone, b: Milestone): Change[] {
  const from = a[kind]
  const to = b[kind]
  if (from === to) return []
  const days = from && to ? differenceInCalendarDays(parseISO(to), parseISO(from)) : undefined
  return [{ kind, key: b.key, team: b.team, title: b.title, from, to, days }]
}

/** What changed from `prev` to `next`, matched by key. Biggest slips first, then done, added, removed. */
export function diffMilestones(prev: Milestone[], next: Milestone[]): Change[] {
  const before = new Map(prev.map((m) => [m.key, m]))
  const after = new Set(next.map((m) => m.key))
  const out: Change[] = []
  for (const m of next) {
    const old = before.get(m.key)
    if (!old) out.push({ kind: 'added', key: m.key, team: m.team, title: m.title, to: m.goal ?? m.deadline })
    else {
      out.push(...moved('goal', old, m), ...moved('deadline', old, m))
      if (!old.done && m.done) out.push({ kind: 'done', key: m.key, team: m.team, title: m.title })
    }
  }
  for (const m of prev) if (!after.has(m.key)) out.push({ kind: 'removed', key: m.key, team: m.team, title: m.title, from: m.goal ?? m.deadline })
  return out.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || Math.abs(b.days ?? 0) - Math.abs(a.days ?? 0) || a.title.localeCompare(b.title))
}

/** Number of milestones whose goal or deadline moved. */
export const movedCount = (changes: Change[]): number =>
  new Set(changes.filter((c) => c.kind === 'goal' || c.kind === 'deadline').map((c) => c.key)).size
