import { format, parseISO } from 'date-fns'
import type { Milestone } from '../domain/types'
import type { Status } from '../domain/timeline'

export const ROW_H = 24
const LANE_PAD = 6
export const COLLAPSED_H = 28
const CHAR_W = 6.5 // estimated label width per character
const LABEL_MAX = 28 // characters before the label is cut with an ellipsis
/** Below this scale (px per day) week lines and weekend shading are too dense to draw. */
export const DETAIL_MIN_PPD = 6

/** One drawable marker: a single milestone, or several shared by all teams. */
export type Item = {
  id: string
  team: string
  title: string
  goal?: string
  deadline?: string
  status: Status
  critical: boolean
  conflict: boolean
  selected: boolean
  color: string
  milestones: Milestone[]
  badge?: string
  tooltip: string
}
export type Lane = { id: string; name: string; color: string; items: Item[] }

export type Entry = { item: Item; x1: number; x2: number; labelX: number; label: string; badgeX: number; right: number }
export type LaidLane = Lane & { top: number; height: number; collapsed: boolean; entries: (Entry & { cy: number })[] }

export const shortDate = (d: string) => format(parseISO(d), 'd MMM')
const truncate = (s: string) => (s.length > LABEL_MAX ? `${s.slice(0, LABEL_MAX - 1)}…` : s)

/** Waterfall: one row per item, ordered by start date (then end date, then title). */
export function layoutLane(
  lane: Lane,
  collapsed: boolean,
  top: number,
  x: (date: string) => number,
  showDeadlines: boolean,
): LaidLane {
  if (collapsed) return { ...lane, top, height: COLLAPSED_H, collapsed, entries: [] }
  const R = (it: Item) => (it.critical ? 8 : 6)
  const entries: Entry[] = lane.items.map((item) => {
    const xs = [item.goal, showDeadlines || !item.goal ? item.deadline : undefined]
      .filter((d): d is string => !!d)
      .map(x)
    const x1 = Math.min(...xs)
    const x2 = Math.max(...xs)
    const label = truncate(item.title)
    const labelX = x2 + R(item) + 5
    const badgeX = labelX + label.length * CHAR_W + 6
    const right = item.badge ? badgeX + item.badge.length * 6 : badgeX - 6
    return { item, x1, x2, labelX, label, badgeX, right }
  })
  entries.sort((a, b) => a.x1 - b.x1 || a.x2 - b.x2 || a.item.title.localeCompare(b.item.title))
  return {
    ...lane,
    top,
    height: entries.length * ROW_H + 2 * LANE_PAD,
    collapsed,
    entries: entries.map((e, i) => ({ ...e, cy: top + LANE_PAD + i * ROW_H + ROW_H / 2 })),
  }
}

export const itemRight = (l: LaidLane) => Math.max(0, ...l.entries.map((e) => e.right))
