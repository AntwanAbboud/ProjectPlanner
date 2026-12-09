import { addDays, endOfMonth, endOfWeek, format, parseISO, startOfMonth, startOfWeek } from 'date-fns'
import type { Milestone, Relevance } from './types'
import { milestoneSpan, milestoneStatus, type Status } from './timeline'

export type View = 'timeline' | 'all' | 'upcoming' | 'conflicts' | 'changes'
export type Range = 'week' | '2w' | 'month' | 'season'
export type Filters = {
  teams: string[]
  range?: Range
  status: Status[]
  relevance: Relevance[]
  person: string
  q: string
}

const VIEWS: View[] = ['timeline', 'all', 'upcoming', 'conflicts', 'changes']
const RANGES: Range[] = ['week', '2w', 'month', 'season']
const STATUSES: Status[] = ['open', 'behind', 'overdue', 'done']
const RELEVANCES: Relevance[] = ['Team', 'Cross-team', 'Car-critical']

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return ''
  }
}
const list = (s: string) => s.split(',').map(decode).filter(Boolean)
const only = <T extends string>(values: string[], allowed: T[]) => values.filter((v): v is T => (allowed as string[]).includes(v))

export function parseHash(hash: string): { view: View; filters: Filters } {
  const p: Record<string, string> = {}
  for (const part of hash.replace(/^#/, '').split('&')) {
    const i = part.indexOf('=')
    if (i > 0) p[part.slice(0, i)] = part.slice(i + 1)
  }
  const view = decode(p.view ?? '')
  const range = decode(p.range ?? '')
  const filters: Filters = {
    teams: list(p.team ?? ''),
    status: only(list(p.status ?? ''), STATUSES),
    relevance: only(list(p.rel ?? ''), RELEVANCES),
    person: decode(p.who ?? ''),
    q: decode(p.q ?? ''),
  }
  if ((RANGES as string[]).includes(range)) filters.range = range as Range
  return { view: (VIEWS as string[]).includes(view) ? (view as View) : 'timeline', filters }
}

export function toHash(view: View, f: Filters): string {
  const enc = encodeURIComponent
  const parts = [
    view !== 'timeline' && `view=${view}`,
    f.teams.length > 0 && `team=${f.teams.map(enc).join(',')}`,
    f.range && `range=${f.range}`,
    f.status.length > 0 && `status=${f.status.join(',')}`,
    f.relevance.length > 0 && `rel=${f.relevance.join(',')}`,
    f.person && `who=${enc(f.person)}`,
    f.q && `q=${enc(f.q)}`,
  ].filter(Boolean)
  return parts.length ? `#${parts.join('&')}` : ''
}

const uniqueSorted = (xs: string[]) => [...new Set(xs)].sort()
export const teamsOf = (ms: Milestone[]) => uniqueSorted(ms.map((m) => m.team))
export const peopleOf = (ms: Milestone[]) => uniqueSorted(ms.flatMap((m) => m.responsible))

const iso = (d: Date) => format(d, 'yyyy-MM-dd')

/** Monday-Sunday of the week containing `today`. */
export function weekBounds(today: string): { start: string; end: string } {
  const t = parseISO(today)
  return { start: iso(startOfWeek(t, { weekStartsOn: 1 })), end: iso(endOfWeek(t, { weekStartsOn: 1 })) }
}

function rangeBounds(range: Range, today: string): { start: string; end: string } {
  const t = parseISO(today)
  if (range === 'week') return weekBounds(today)
  if (range === '2w') return { start: today, end: iso(addDays(t, 14)) }
  if (range === 'month') return { start: iso(startOfMonth(t)), end: iso(endOfMonth(t)) }
  const year = t.getMonth() >= 8 ? t.getFullYear() : t.getFullYear() - 1
  return { start: `${year}-09-01`, end: `${year + 1}-08-31` }
}

/** Case-insensitive match on title, team and comment (people have their own filter). An empty query matches everything. */
export function matchesQuery(m: Milestone, query: string): boolean {
  const q = query.trim().toLowerCase()
  return !q || [m.title, m.team, m.comment ?? ''].some((s) => s.toLowerCase().includes(q))
}

export function applyFilters(ms: Milestone[], f: Filters, today: string): Milestone[] {
  const bounds = f.range && rangeBounds(f.range, today)
  const person = f.person.toLowerCase()
  return ms.filter((m) => {
    if (f.teams.length && !f.teams.includes(m.team)) return false
    if (f.relevance.length && !(m.relevance && f.relevance.includes(m.relevance))) return false
    if (f.status.length && !f.status.includes(milestoneStatus(m, today))) return false
    if (person && !m.responsible.some((r) => r.toLowerCase() === person)) return false
    if (!matchesQuery(m, f.q)) return false
    if (bounds) {
      const span = milestoneSpan(m)
      if (!span || span.end < bounds.start || span.start > bounds.end) return false
    }
    return true
  })
}
