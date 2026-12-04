import { useLayoutEffect, useRef, useState } from 'react'
import type { Milestone } from '../domain/types'
import {
  PX_PER_DAY,
  dayOffset,
  groupByTeam,
  milestoneSpan,
  milestoneStatus,
  ticks,
  timeRange,
  type Status,
  type Zoom,
} from '../domain/timeline'
import { packRows } from './timelineLayout'

const ZOOMS: { zoom: Zoom; label: string }[] = [
  { zoom: 'week', label: 'Week' },
  { zoom: 'month', label: 'Month' },
  { zoom: 'season', label: 'Season' },
]
const LABEL_W = 130 // left column for lane labels
const AXIS_H = 24
const ROW_H = 22
const LANE_PAD = 6
const MARKER = 5 // marker half-size
const CHAR_W = 6.5 // estimated label width per character
const COLORS: Record<Status, string> = { open: '#2563eb', overdue: '#dc2626', done: '#9ca3af' }

/** Lanes per team (first-seen order); items packed into sub-rows so labels don't overlap. */
function layoutLanes(dated: Milestone[], x: (date: string) => number) {
  let top = AXIS_H
  let maxRight = 0
  const lanes = groupByTeam(dated).map(({ team, milestones }) => {
    const items = milestones.map((m) => {
      const span = milestoneSpan(m)!
      const x1 = x(span.start)
      const x2 = x(span.end)
      const right = x2 + MARKER + 4 + m.title.length * CHAR_W
      maxRight = Math.max(maxRight, right)
      return { m, x1, x2, right }
    })
    const rows = packRows(items.map((it) => ({ start: it.x1 - MARKER, end: it.right })), 8)
    const height = (Math.max(0, ...rows) + 1) * ROW_H + 2 * LANE_PAD
    const laneTop = top
    top += height
    return {
      team,
      top: laneTop,
      height,
      items: items.map((it, i) => ({ ...it, cy: laneTop + LANE_PAD + rows[i] * ROW_H + ROW_H / 2 })),
    }
  })
  return { lanes, height: top, maxRight }
}

type Props = {
  milestones: Milestone[]
  today: string
  selectedKey?: string
  onSelect: (m: Milestone) => void
}

export function Timeline({ milestones, today, selectedKey, onSelect }: Props) {
  const [zoom, setZoom] = useState<Zoom>('month')
  const [scrollX, setScrollX] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)

  const ppd = PX_PER_DAY[zoom]
  const range = timeRange(milestones, today)
  const x = (date: string) => LABEL_W + (dayOffset(date, range.start) + 0.5) * ppd
  const todayX = x(today)

  const dated = milestones.filter((m) => milestoneSpan(m))
  const undated = milestones.length - dated.length

  const { lanes, height, maxRight } = layoutLanes(dated, x)
  const width = Math.ceil(Math.max(x(range.end) + ppd, maxRight + 8))

  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = Math.max(0, todayX - LABEL_W - el.clientWidth / 3)
    // todayX only changes with zoom or a new data range, so user scrolling isn't overridden.
  }, [todayX])

  return (
    <section>
      <div role="group" aria-label="Zoom" style={{ marginBottom: 8 }}>
        {ZOOMS.map((z) => (
          <button key={z.zoom} type="button" aria-pressed={zoom === z.zoom} onClick={() => setZoom(z.zoom)}
            style={{ fontWeight: zoom === z.zoom ? 'bold' : undefined, marginRight: 4 }}>
            {z.label}
          </button>
        ))}
      </div>
      <div ref={scroller} onScroll={(e) => setScrollX(e.currentTarget.scrollLeft)}
        style={{ overflowX: 'auto', border: '1px solid #e5e7eb' }}>
        <svg width={width} height={height} style={{ display: 'block', fontSize: 11, fontFamily: 'inherit' }}>
          {lanes.map((lane, i) => (
            <rect key={lane.team} x={0} y={lane.top} width={width} height={lane.height} fill={i % 2 ? '#ffffff' : '#f3f4f6'} />
          ))}
          {ticks(range, zoom).map((t) => (
            <g key={t.date}>
              <line x1={x(t.date)} x2={x(t.date)} y1={AXIS_H - 6} y2={height} stroke="#e5e7eb" />
              <text x={x(t.date) + 3} y={AXIS_H - 10} fill="#6b7280">{t.label}</text>
            </g>
          ))}
          <line data-testid="today-line" x1={todayX} x2={todayX} y1={0} y2={height} stroke="#f59e0b" strokeWidth={2} />
          {lanes.flatMap((lane) =>
            lane.items.map(({ m, x1, x2, right, cy }) => {
              const status = milestoneStatus(m, today)
              const color = COLORS[status]
              const selected = m.key === selectedKey
              return (
                <g key={m.key} role="button" tabIndex={0} aria-label={m.title} aria-pressed={selected}
                  data-status={status} style={{ cursor: 'pointer' }} opacity={status === 'done' ? 0.6 : 1}
                  onClick={() => onSelect(m)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect(m)
                    }
                  }}>
                  <title>{m.title}</title>
                  <rect x={x1 - MARKER - 2} y={cy - ROW_H / 2 + 1} width={right - x1 + MARKER + 4} height={ROW_H - 2}
                    rx={3} fill={selected ? '#fde68a' : 'transparent'} />
                  {x2 > x1 && <line x1={x1} x2={x2} y1={cy} y2={cy} stroke={color} strokeWidth={2} />}
                  {m.goal && <circle data-marker="goal" cx={x(m.goal)} cy={cy} r={MARKER} fill={color} />}
                  {m.deadline && (
                    <rect data-marker="deadline" x={x(m.deadline) - MARKER} y={cy - MARKER} width={2 * MARKER}
                      height={2 * MARKER} fill="#fff" stroke={color} strokeWidth={2} />
                  )}
                  <text x={x2 + MARKER + 4} y={cy + 4} fill={status === 'overdue' ? color : '#111827'}
                    fontWeight={selected ? 'bold' : undefined}>
                    {m.title}
                  </text>
                </g>
              )
            }),
          )}
          {/* Lane labels stay pinned to the left edge of the visible area. */}
          {lanes.map((lane) => (
            <g key={lane.team} transform={`translate(${scrollX},0)`} pointerEvents="none">
              <rect x={0} y={lane.top} width={LABEL_W - 8} height={lane.height} fill="#ffffffcc" />
              <text x={6} y={lane.top + LANE_PAD + 15} fontWeight="bold" fontSize={12}>{lane.team}</text>
            </g>
          ))}
        </svg>
      </div>
      {undated > 0 && <p>{`${undated} milestones without dates are not shown`}</p>}
    </section>
  )
}
