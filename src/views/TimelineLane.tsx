import { addDays, format, parseISO } from 'date-fns'
import type { Milestone } from '../domain/types'
import { weekendDays, weekCells, monthCells } from '../domain/timeline'
import { CLUSTER_BELOW_PPD, ROW_H, shortDate, type Entry, type LaidLane } from './timelineLayout'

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
  onZoomTo: (day: number) => void
}

/** One SVG holding a stack of lanes: backgrounds, weekend shading, grid, then items. */
export function LaneGroup({ lanes, width, height, range, ppd, x, todayX, showDeadlines, onSelect, onZoomTo }: GroupProps) {
  return (
    <svg width={width} height={height} className="tl-svg">
      {lanes.map((l, i) => (
        <rect key={l.id} x={0} y={l.top} width={width} height={l.height} className={i % 2 ? 'tl-lane-odd' : 'tl-lane-even'} />
      ))}
      {ppd >= CLUSTER_BELOW_PPD &&
        weekendDays(range).map((d) => (
          <rect key={d} x={x(d) - ppd / 2} y={0} width={2 * ppd} height={height} className="tl-weekend" />
        ))}
      {monthCells(range).map((c) => (
        <line key={c.date} x1={x(c.date) - ppd / 2} x2={x(c.date) - ppd / 2} y1={0} y2={height} className="tl-grid" />
      ))}
      {ppd >= CLUSTER_BELOW_PPD &&
        weekCells(range).map((c) => (
          <line key={c.date} x1={x(c.date) - ppd / 2} x2={x(c.date) - ppd / 2} y1={0} y2={height} className="tl-grid tl-grid-week" />
        ))}
      <line x1={todayX} x2={todayX} y1={0} y2={height} className="tl-today" />
      {lanes.flatMap((l) =>
        l.entries.map((e) =>
          e.kind === 'bubble' ? (
            <g
              key={e.ids[0]}
              role="button"
              tabIndex={0}
              aria-label={`${e.ids.length} milestones around ${shortDate(format(addDays(parseISO(range.start), e.day), 'yyyy-MM-dd'))}, zoom in`}
              className="tl-item tl-bubble"
              onClick={() => onZoomTo(e.day)}
              onKeyDown={(ev) => activate(ev, () => onZoomTo(e.day))}
            >
              <circle cx={e.x} cy={e.cy} r={12} />
              <text x={e.x} y={e.cy} className="tl-bubble-text">{`+${e.ids.length}`}</text>
            </g>
          ) : (
            <ItemMark key={e.item.id} e={e} cy={e.cy} x={x} showDeadlines={showDeadlines} onSelect={onSelect} />
          ),
        ),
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
  e: Extract<Entry, { kind: 'item' }>
  cy: number
  x: (date: string) => number
  showDeadlines: boolean
  onSelect: (m: Milestone) => void
}) {
  const { item } = e
  const r = item.critical ? 8 : 6
  const fill = item.status === 'done' ? 'var(--muted)' : item.status === 'overdue' ? 'var(--red)' : item.color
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
        <line x1={gx} x2={dx} y1={cy} y2={cy} stroke={item.color} strokeWidth={3} opacity={0.45} />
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
