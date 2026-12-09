import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import type { Milestone } from '../domain/types'
import { mergeShared } from '../domain/allTeams'
import { teamColor } from '../domain/teamColors'
import {
  PX_PER_DAY,
  clampPpd,
  dayOffset,
  formatDate,
  groupByTeam,
  milestoneSpan,
  milestoneStatus,
  monthCells,
  presetFor,
  timeRange,
  weekCells,
  type Preset,
} from '../domain/timeline'
import { LaneGroup } from './TimelineLane'
import { TimelineSearch } from './TimelineSearch'
import { itemRight, layoutLane, type Item, type Lane, type LaidLane } from './timelineLayout'

const PRESETS: { preset: Preset; label: string }[] = [
  { preset: '2weeks', label: '2 weeks' },
  { preset: 'month', label: 'Month' },
  { preset: 'quarter', label: 'Quarter' },
  { preset: 'season', label: 'Season' },
]
const LABEL_W = 170 // sticky lane-label column
const HEAD_ROW = 18
const ALL_TEAMS = 'All teams'
const DRAG_THRESHOLD = 4
const KEY_ZOOM = 1.25
const MONTH_CHAR_W = 7 // header month font is ~11px bold

type Props = {
  milestones: Milestone[]
  today: string
  selectedKey?: string
  conflictKeys?: Set<string>
  /** The status filter asks for done items, so past ones must not be hidden. */
  showDone?: boolean
  onSelect: (m: Milestone) => void
}

export function Timeline({ milestones, today, selectedKey, conflictKeys, showDone, onSelect }: Props) {
  const [ppd, setPpd] = useState(PX_PER_DAY.month)
  const [showDeadlines, setShowDeadlines] = useState(false)
  const [showPast, setShowPast] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set([ALL_TEAMS]))
  const scroller = useRef<HTMLDivElement>(null)

  const range = timeRange(milestones, today)
  const x = (date: string) => (dayOffset(date, range.start) + 0.5) * ppd
  const todayDays = dayOffset(today, range.start) + 0.5
  const todayX = todayDays * ppd

  const dated = milestones.filter((m) => milestoneSpan(m))
  const undated = milestones.length - dated.length
  // Finished work in the past is the bulk of the data and buries what is open; hide it unless asked.
  const isOldDone = (m: Milestone) => m.done && (m.deadline ?? m.goal ?? today) < today
  const hidden = showPast || showDone ? 0 : dated.filter(isOldDone).length
  const { shared, rest } = mergeShared(hidden ? dated.filter((m) => !isOldDone(m)) : dated)

  const detail = (m: Milestone) =>
    [m.title, m.team, [m.goal, m.deadline].filter(Boolean).map((d) => formatDate(d!)).join(' → '), m.responsible.join(', '), milestoneStatus(m, today)]
      .filter(Boolean)
      .join('\n')
  const toItem = (m: Milestone): Item => ({
    id: m.key, team: m.team, title: m.title, goal: m.goal, deadline: m.deadline,
    status: milestoneStatus(m, today), critical: m.relevance === 'Car-critical',
    conflict: !!conflictKeys?.has(m.key), selected: m.key === selectedKey,
    color: teamColor(m.team), milestones: [m], tooltip: detail(m),
  })
  const sharedItems: Item[] = shared.map((s) => ({
    id: s.key, team: ALL_TEAMS, title: s.title, goal: s.goal, deadline: s.deadline,
    status: milestoneStatus(s, today), critical: s.milestones.some((m) => m.relevance === 'Car-critical'),
    conflict: s.milestones.some((m) => conflictKeys?.has(m.key)), selected: s.milestones.some((m) => m.key === selectedKey),
    color: 'var(--ink)', milestones: s.milestones, badge: `×${s.teams.length} teams`,
    tooltip: [s.title, s.teams.join(', '), milestoneStatus(s, today)].join('\n'),
  }))
  const lanes: Lane[] = groupByTeam(rest).map(({ team, milestones: ms }) => ({
    id: team, name: team, color: teamColor(team), items: ms.map(toItem),
  }))
  const pinned: Lane[] = sharedItems.length ? [{ id: ALL_TEAMS, name: ALL_TEAMS, color: 'var(--ink)', items: sharedItems }] : []

  const stack = (ls: Lane[]): { laid: LaidLane[]; height: number } => {
    let top = 0
    const laid = ls.map((l) => {
      const lane = layoutLane(l, collapsed.has(l.id), top, x, showDeadlines)
      top += lane.height
      return lane
    })
    return { laid, height: top }
  }
  const pin = stack(pinned)
  const body = stack(lanes)
  // A month label must fit before the next month starts: full text, else the 3-letter name, else none.
  const months = monthCells(range)
  const monthLabels = months.flatMap((c, i) => {
    const sx = Math.max(x(c.date) - ppd / 2, 0) + 4
    const room = (i + 1 < months.length ? x(months[i + 1].date) - ppd / 2 : Infinity) - sx - 4
    const text = room >= c.label.length * MONTH_CHAR_W ? c.label : room >= 3 * MONTH_CHAR_W ? c.label.slice(0, 3) : ''
    return text ? [{ date: c.date, sx, text }] : []
  })
  const width = Math.ceil(Math.max(x(range.end) + ppd, ...pin.laid.map(itemRight), ...body.laid.map(itemRight)) + 8)

  // Latest values for the native listeners and layout effects below.
  const live = useRef({ ppd, todayDays })
  useLayoutEffect(() => {
    live.current = { ppd, todayDays }
  })
  // Date (as fractional days from range.start) to keep at viewport x `v` once the new scale renders.
  const pending = useRef<{ days: number; v: number } | null>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null)
  const swallowClick = useRef(false)

  // A fresh object per pick, so picking the same milestone twice scrolls again.
  const [jump, setJump] = useState<{ key: string }>()
  const jumpTo = (m: Milestone) => {
    if (isOldDone(m)) setShowPast(true)
    const inShared = mergeShared(dated).shared.some((s) => s.milestones.some((x) => x.key === m.key))
    setCollapsed((c) => {
      const n = new Set(c)
      n.delete(inShared ? ALL_TEAMS : m.team)
      return n
    })
    setJump({ key: m.key })
    if (m.key !== selectedKey) onSelect(m)
  }
  const focusV = (frac: number) => {
    const w = scroller.current?.clientWidth ?? 0
    return LABEL_W + Math.max(0, w - LABEL_W) * frac
  }
  const place = (days: number, v: number) => {
    if (scroller.current) scroller.current.scrollLeft = Math.max(0, days * live.current.ppd - (v - LABEL_W))
  }
  const goToday = () => place(live.current.todayDays, focusV(1 / 3))
  const setScale = (next: number, days: number, v: number) => {
    if (next === live.current.ppd) return false
    pending.current = { days, v }
    live.current.ppd = next
    setPpd(next)
    return true
  }
  const zoomBy = (factor: number, v: number) => {
    const el = scroller.current
    if (!el) return
    const cur = live.current.ppd
    const days = pending.current?.days ?? (el.scrollLeft + v - LABEL_W) / cur
    setScale(clampPpd(cur * factor), days, v)
  }
  const choosePreset = (p: Preset) => {
    if (!setScale(PX_PER_DAY[p], live.current.todayDays, focusV(1 / 3))) goToday()
  }

  // After a search pick has rendered (lane expanded, past shown), scroll its row into view.
  useLayoutEffect(() => {
    if (!jump) return
    const el = scroller.current
    const hit = (l: LaidLane) => l.entries.find((e) => e.item.milestones.some((m) => m.key === jump.key))
    const pinned = pin.laid.map(hit).find(Boolean)
    const entry = pinned ?? body.laid.map(hit).find(Boolean)
    if (!el || !entry) return
    place(entry.x1 / live.current.ppd, focusV(1 / 3))
    if (!pinned) {
      const top = 2 * HEAD_ROW + pin.height // sticky header + pinned lane
      el.scrollTop = Math.max(0, top + entry.cy - (el.clientHeight + top) / 2)
    }
  }, [jump]) // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    if (!pending.current) return
    place(pending.current.days, pending.current.v)
    pending.current = null
  }, [ppd]) // eslint-disable-line react-hooks/exhaustive-deps
  // Put today at ~1/3 of the viewport when the data range changes (not on user scroll).
  useLayoutEffect(goToday, [range.start, range.end]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = scroller.current!
    // React's onWheel is passive; Ctrl+wheel must preventDefault to stop browser page zoom.
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomBy(Math.exp(-e.deltaY * 0.002), e.clientX - el.getBoundingClientRect().left)
      } else if (e.shiftKey) {
        e.preventDefault()
        el.scrollLeft += e.deltaX || e.deltaY
      }
    }
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest?.('input, select, textarea, [contenteditable]')) return
      if (e.key === '+' || e.key === '=') zoomBy(KEY_ZOOM, focusV(1 / 2))
      else if (e.key === '-' || e.key === '_') zoomBy(1 / KEY_ZOOM, focusV(1 / 2))
      else if (e.key === 't') goToday()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    document.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('wheel', onWheel)
      document.removeEventListener('keydown', onKey)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swallowClick.current = false
    const el = e.currentTarget
    if (e.button !== 0 || (e.target as Element).closest('[role=button], button, input, label')) return
    drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, moved: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) <= DRAG_THRESHOLD) return
    if (!d.moved) e.currentTarget.setPointerCapture?.(e.pointerId)
    d.moved = true
    e.currentTarget.scrollLeft = d.left - dx
    e.currentTarget.scrollTop = d.top - dy
  }
  const endDrag = () => {
    swallowClick.current = !!drag.current?.moved
    drag.current = null
  }

  const toggleLane = (id: string) =>
    setCollapsed((c) => {
      const n = new Set(c)
      if (!n.delete(id)) n.add(id)
      return n
    })
  const labels = (laid: LaidLane[]) =>
    laid.map((l) => (
      <div key={l.id} className="tl-lane-label" style={{ top: l.top, height: l.height }}>
        <button type="button" aria-label={`${l.collapsed ? 'Expand' : 'Collapse'} ${l.name}`} onClick={() => toggleLane(l.id)}>
          {l.collapsed ? '▸' : '▾'}
        </button>
        <span className="tl-dot" style={{ background: l.color }} />
        <span className="tl-lane-name">{l.name}</span>{' '}
        <span className="tl-count">{l.items.filter((it) => it.status !== 'done').length}</span>
      </div>
    ))
  const group = (g: { laid: LaidLane[]; height: number }) => (
    <LaneGroup
      lanes={g.laid} width={width} height={g.height} range={range} ppd={ppd} x={x} todayX={todayX}
      showDeadlines={showDeadlines} onSelect={onSelect}
    />
  )

  return (
    <section>
      <div role="group" aria-label="Zoom" className="tl-controls">
        <span className="seg">
          {PRESETS.map((z) => (
            <button key={z.preset} type="button" aria-pressed={presetFor(ppd) === z.preset} onClick={() => choosePreset(z.preset)}>
              {z.label}
            </button>
          ))}
        </span>
        <TimelineSearch milestones={milestones} onPick={jumpTo} />
        <button type="button" className="chip" onClick={goToday}>Today</button>
        <label>
          <input type="checkbox" checked={showDeadlines} onChange={(e) => setShowDeadlines(e.target.checked)} />
          Show hard deadlines
        </label>
        <label>
          <input type="checkbox" checked={showPast || !!showDone} disabled={!!showDone} onChange={(e) => setShowPast(e.target.checked)} />
          {hidden ? `Show past (${hidden} done hidden)` : 'Show past'}
        </label>
        <span className="tl-legend" aria-label="Colour legend">
          <span className="tl-swatch" style={{ background: 'var(--green)' }} />Done
          <span className="tl-swatch" style={{ background: 'var(--red)' }} />Past deadline
          <span className="tl-swatch" style={{ background: 'var(--yellow)' }} />Past goal
          <span className="tl-swatch" style={{ background: 'var(--gray)' }} />Upcoming
        </span>
      </div>
      <div
        ref={scroller}
        data-testid="timeline-scroller"
        className="tl-scroller"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={(e) => {
          if (!swallowClick.current) return
          swallowClick.current = false
          e.stopPropagation()
        }}
      >
        <div className="tl-inner" style={{ width: LABEL_W + width }}>
          <div className="tl-today-line" data-testid="today-line" style={{ left: LABEL_W + todayX - 1 }} />
          <div className="tl-top">
            <div className="tl-row">
              <div className="tl-label-col" style={{ height: 2 * HEAD_ROW }} />
              <svg width={width} height={2 * HEAD_ROW} className="tl-svg tl-header">
                {monthLabels.map((m) => (
                  <text key={m.date} x={m.sx} y={HEAD_ROW - 5} className="tl-month">{m.text}</text>
                ))}
                {weekCells(range).map((c) => (
                  <text key={c.date} x={x(c.date) - ppd / 2 + 3} y={2 * HEAD_ROW - 5} className="tl-week">{c.week}</text>
                ))}
                <g className="tl-today-flag">
                  <rect x={todayX - 22} y={HEAD_ROW + 2} width={44} height={HEAD_ROW - 3} rx={3} />
                  <text x={todayX} y={2 * HEAD_ROW - 5}>Today</text>
                </g>
              </svg>
            </div>
            {pin.laid.length > 0 && (
              <div className="tl-row tl-pinned">
                <div className="tl-label-col" style={{ height: pin.height }}>{labels(pin.laid)}</div>
                {group(pin)}
              </div>
            )}
          </div>
          <div className="tl-row">
            <div className="tl-label-col" style={{ height: body.height }}>{labels(body.laid)}</div>
            {group(body)}
          </div>
        </div>
      </div>
      {undated > 0 && <p>{`${undated} milestones without dates are not shown`}</p>}
    </section>
  )
}
