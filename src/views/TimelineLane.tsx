import { useId } from 'react'
import type { Milestone } from '../domain/types'
import { weekendDays, weekCells, monthCells } from '../domain/timeline'
import { DETAIL_MIN_PPD, ROW_H, shortDate, type Entry, type LaidLane } from './timelineLayout'

const STATUS_FILL = { done: 'var(--green)', overdue: 'var(--red)', behind: 'var(--yellow)', open: 'var(--gray)' } as const
const diamond = (cx: number, cy: number, r: number) => `M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`

type GroupProps = {
  lanes: LaidLane[]
  width: number
  height: number
  range: { start: string; end: string }
  ppd: number
  x: (date: string) => number
  todayX: number
  showDeadlines: boolean
  onSelect: (m: Milestone) => void
}

/** One SVG holding a stack of lanes: backgrounds, weekend shading, grid, then items. */
export function LaneGroup({ lanes, width, height, range, ppd, x, todayX, showDeadlines, onSelect }: GroupProps) {
  const uid = useId()
  const detail = ppd >= DETAIL_MIN_PPD
  // Weekend shading and week lines are SVG patterns: a handful of nodes however long the axis is.
  const firstSat = weekendDays(range)[0]
  const firstMon = weekCells(range)[0]?.date
  return (
    <svg width={width} height={height} className="tl-svg">
      <defs>
        {firstSat && (
          <pattern id={`${uid}-we`} patternUnits="userSpaceOnUse" x={x(firstSat) - ppd / 2} width={7 * ppd} height={64}>
            <rect width={2 * ppd} height={64} className="tl-weekend" />
          </pattern>
        )}
        {firstMon && (
          <pattern id={`${uid}-wk`} patternUnits="userSpaceOnUse" x={x(firstMon) - ppd / 2} width={7 * ppd} height={64}>
            <line x1={0} x2={0} y1={0} y2={64} className="tl-grid tl-grid-week" />
          </pattern>
        )}
      </defs>
      {lanes.map((l, i) => (
        <rect key={l.id} x={0} y={l.top} width={width} height={l.height} className={i % 2 ? 'tl-lane-odd' : 'tl-lane-even'} />
      ))}
      {detail && firstSat && <rect x={0} y={0} width={width} height={height} fill={`url(#${uid}-we)`} />}
      {monthCells(range).map((c) => (
        <line key={c.date} x1={x(c.date) - ppd / 2} x2={x(c.date) - ppd / 2} y1={0} y2={height} className="tl-grid" />
      ))}
      {detail && firstMon && <rect x={0} y={0} width={width} height={height} fill={`url(#${uid}-wk)`} />}
      <line x1={todayX} x2={todayX} y1={0} y2={height} className="tl-today" />
      {lanes.flatMap((l) =>
        l.entries.map((e) => <ItemMark key={e.item.id} e={e} cy={e.cy} x={x} showDeadlines={showDeadlines} onSelect={onSelect} />),
      )}
    </svg>
  )
}

function activate(ev: React.KeyboardEvent, fn: () => void) {
  if (ev.key === 'Enter' || ev.key === ' ') {
    ev.preventDefault()
    fn()
  }
}

function ItemMark({
  e,
  cy,
  x,
  showDeadlines,
  onSelect,
}: {
  e: Entry
  cy: number
  x: (date: string) => number
  showDeadlines: boolean
  onSelect: (m: Milestone) => void
}) {
  const { item } = e
  const r = item.critical ? 8 : 6
  const fill = STATUS_FILL[item.status]
  const gx = item.goal ? x(item.goal) : undefined
  const dx = item.deadline && (showDeadlines || !item.goal) ? x(item.deadline) : undefined
  const select = () => onSelect(item.milestones[0])
  const glyphText = item.status === 'done' ? '✓' : item.status === 'overdue' ? '!' : undefined
  const label = [item.team, item.title].join(': ')
  const aria = `${label}${item.goal ? `, goal ${shortDate(item.goal)}` : ''}, ${item.status}`
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={aria}
      aria-pressed={item.selected}
      data-status={item.status}
      data-conflict={item.conflict ? 'true' : undefined}
      className="tl-item"
      onClick={select}
      onKeyDown={(ev) => activate(ev, select)}
    >
      <title>{item.tooltip}</title>
      <rect
        x={e.x1 - r - 3} y={cy - ROW_H / 2 + 1} width={e.right - e.x1 + r + 6} height={ROW_H - 2} rx={4}
        className={item.selected ? 'tl-hit tl-selected' : 'tl-hit'}
      />
      {gx !== undefined && dx !== undefined && (
        <line x1={gx} x2={dx} y1={cy} y2={cy} stroke={fill} strokeWidth={3} opacity={0.45} />
      )}
      {dx !== undefined && (
        <rect data-marker="deadline" x={dx - 1.5} y={cy - 7} width={3} height={14} className="tl-deadline" stroke={fill} />
      )}
      {item.conflict && <circle cx={gx ?? dx} cy={cy} r={r + 4} className="tl-ring" />}
      {gx !== undefined && (
        <>
          <path data-marker="goal" d={diamond(gx, cy, r)} fill={fill} />
          {glyphText && (
            <text x={gx} y={cy} className="tl-glyph-text" fontSize={item.critical ? 11 : 9}>{glyphText}</text>
          )}
        </>
      )}
      <text
        x={e.labelX} y={cy} className={`tl-label tl-label-${item.status}`}
        fontWeight={item.critical || item.selected ? 700 : undefined}
      >
        {e.label}
      </text>
      {item.badge && (
        <text x={e.badgeX} y={cy} className="tl-badge">{item.badge}</text>
      )}
    </g>
  )
}
