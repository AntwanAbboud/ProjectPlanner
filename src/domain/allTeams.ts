import type { Milestone } from './types'

export type SharedMilestone = {
  key: string
  title: string
  goal?: string
  deadline?: string
  teams: string[]
  milestones: Milestone[]
  done: boolean
}

const normalize = (t: string) => t.trim().toLowerCase().replace(/\s+/g, ' ')

/** Milestones with the same title, goal and deadline in 2+ teams merge into one shared item. */
export function mergeShared(ms: Milestone[]): { shared: SharedMilestone[]; rest: Milestone[] } {
  const groups = new Map<string, Milestone[]>()
  for (const m of ms) {
    const key = `${normalize(m.title)}|${m.goal ?? ''}|${m.deadline ?? ''}`
    const g = groups.get(key)
    if (g) g.push(m)
    else groups.set(key, [m])
  }
  const shared: SharedMilestone[] = []
  const merged = new Set<Milestone>()
  for (const [key, g] of groups) {
    const teams = [...new Set(g.map((m) => m.team))]
    if (teams.length < 2) continue
    g.forEach((m) => merged.add(m))
    shared.push({
      key: `shared:${key}`,
      title: g[0].title,
      goal: g[0].goal,
      deadline: g[0].deadline,
      teams,
      milestones: g,
      done: g.every((m) => m.done),
    })
  }
  return { shared, rest: ms.filter((m) => !merged.has(m)) }
}
