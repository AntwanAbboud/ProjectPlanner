import { format, parseISO } from 'date-fns'
import type { Milestone } from '../domain/types'
import { clusterByX } from '../domain/cluster'
import type { Status } from '../domain/timeline'

/**
 * Greedy interval packing: process intervals by start; each goes into the lowest row whose
 * last end + gap <= its start. Returns the row index per interval, in input order.
 */
export function packRows(intervals: { start: number; end: number }[], gap: number): number[] {
  const order = intervals.map((_, i) => i).sort((a, b) => intervals[a].start - intervals[b].start)
  const rowEnds: number[] = []
  const rows: number[] = new Array(intervals.length)
  for (const i of order) {
    const { start, end } = intervals[i]
    let r = rowEnds.findIndex((e) => e + gap <= start)
    if (r === -1) r = rowEnds.length
    rowEnds[r] = end
    rows[i] = r
  }
  return rows
}

export const ROW_H = 24
const LANE_PAD = 6
export const COLLAPSED_H = 28
const CHAR_W = 6.5 // estimated label width per character
const LABEL_MAX = 28 // characters before the label is cut with an ellipsis
const CLUSTER_GAP = 14
export const CLUSTER_BELOW_PPD = 6
const MIN_BUBBLE = 3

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

export type Entry =
  | { kind: 'item'; item: Item; x1: number; x2: number; labelX: number; label: string; badgeX: number; right: number }
  | { kind: 'bubble'; ids: string[]; x: number; day: number }
export type LaidLane = Lane & { top: number; height: number; collapsed: boolean; entries: (Entry & { cy: number })[] }

export const shortDate = (d: string) => format(parseISO(d), 'd MMM')
const truncate = (s: string) => (s.length > LABEL_MAX ? `${s.slice(0, LABEL_MAX - 1)}…` : s)

/** Position items in a lane: cluster dense goals (zoomed out), then pack into sub-rows. */
export function layoutLane(
  lane: Lane,
  collapsed: boolean,
  top: number,
  ppd: number,
  x: (date: string) => number,
  showDeadlines: boolean,
): LaidLane {
  if (collapsed) return { ...lane, top, height: COLLAPSED_H, collapsed, entries: [] }
  const anchor = (it: Item) => x((it.goal ?? it.deadline)!)
  const entries: Entry[] = []
  let single = lane.items
  if (ppd < CLUSTER_BELOW_PPD) {
    const clusters = clusterByX(
      lane.items.filter((it) => !it.selected).map((it) => ({ id: it.id, x: anchor(it) })),
      CLUSTER_GAP,
    )
    const clustered = new Set<string>()
    for (const c of clusters) {
      if (c.ids.length < MIN_BUBBLE) continue
      c.ids.forEach((id) => clustered.add(id))
      entries.push({ kind: 'bubble', ids: c.ids, x: c.x, day: Math.round(c.x / ppd - 0.5) })
    }
    single = lane.items.filter((it) => !clustered.has(it.id))
  }
  const R = (it: Item) => (it.critical ? 8 : 6)
  for (const item of single) {
    const xs = [item.goal, showDeadlines || !item.goal ? item.deadline : undefined]
      .filter((d): d is string => !!d)
      .map(x)
    const x1 = Math.min(...xs)
    const x2 = Math.max(...xs)
    const label = truncate(item.title)
    const labelX = x2 + R(item) + 5
    const badgeX = labelX + label.length * CHAR_W + 6
    const right = item.badge ? badgeX + item.badge.length * 6 : badgeX - 6
    entries.push({ kind: 'item', item, x1, x2, labelX, label, badgeX, right })
  }
  const extent = (e: Entry) => (e.kind === 'bubble' ? { start: e.x - 12, end: e.x + 12 } : { start: e.x1 - 9, end: e.right })
  const rows = packRows(entries.map(extent), 6)
  const height = (Math.max(0, ...rows) + 1) * ROW_H + 2 * LANE_PAD
  return {
    ...lane,
    top,
    height,
    collapsed,
    entries: entries.map((e, i) => ({ ...e, cy: top + LANE_PAD + rows[i] * ROW_H + ROW_H / 2 })),
  }
}

export const itemRight = (l: LaidLane) => Math.max(0, ...l.entries.map((e) => (e.kind === 'bubble' ? e.x + 12 : e.right)))

