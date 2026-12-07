import { weekBounds } from './filters'
import { milestoneStatus } from './timeline'
import type { Milestone } from './types'

export type Summary = { dueThisWeek: number; overdue: number; pastGoal: number; conflicts: number; moved: number | null }

/** `moved` is null until there is an earlier snapshot to compare with. */
export function summarize(ms: Milestone[], conflicts: number, today: string, moved: number | null = null): Summary {
  const { end } = weekBounds(today)
  let dueThisWeek = 0
  let overdue = 0
  let pastGoal = 0
  for (const m of ms) {
    const status = milestoneStatus(m, today)
    if (status === 'overdue') overdue++
    else if (status === 'behind') pastGoal++
    const due = m.deadline ?? m.goal
    if (!m.done && due && due >= today && due <= end) dueThisWeek++
  }
  return { dueThisWeek, overdue, pastGoal, conflicts, moved }
}
