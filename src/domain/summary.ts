import { weekBounds } from './filters'
import { milestoneStatus } from './timeline'
import type { Milestone } from './types'

export type Summary = { dueThisWeek: number; overdue: number; conflicts: number; moved: null }

export function summarize(ms: Milestone[], conflicts: number, today: string): Summary {
  const { end } = weekBounds(today)
  let dueThisWeek = 0
  let overdue = 0
  for (const m of ms) {
    if (milestoneStatus(m, today) === 'overdue') overdue++
    const due = m.deadline ?? m.goal
    if (!m.done && due && due >= today && due <= end) dueThisWeek++
  }
  return { dueThisWeek, overdue, conflicts, moved: null }
}
