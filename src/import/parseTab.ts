import Papa from 'papaparse'
import { format, isValid, parse } from 'date-fns'
import type { ImportResult, ImportWarning, Milestone, Relevance } from '../domain/types'

// Header prefix (lowercased) -> field. Order matters: first matching prefix wins.
const COLUMNS = [
  ['milestone', 'title'],
  ['goal', 'goal'],
  ['deadline', 'deadline'],
  ['responsible', 'responsible'],
  ['done?', 'done'],
  ['done date', 'doneDate'],
  ['comment', 'comment'],
  ['id', 'id'],
  ['depends on', 'dependsOn'],
  ['relevance', 'relevance'],
  ['original goal', 'originalGoal'],
] as const
type Field = (typeof COLUMNS)[number][1]

const RELEVANCE: readonly string[] = ['Team', 'Cross-team', 'Car-critical'] satisfies Relevance[]
const DATE_RE = /^(\d{1,2}\/\d{1,2}\/(?:\d{4}|\d{2}))(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?$/

/** Cell values that mean "no date", not a typo. */
/** Scope: the planner only covers 2026 and 2027. Other years are sheet typos (e.g. 1026) and are ignored with a warning. */
const MIN_YEAR = 2026
const MAX_YEAR = 2027
const DATE_LIKE = /^\d{1,2}\/\d{1,2}\/\d{2,4}/
const NO_DATE = new Set(['-', '–', 'n/a'])

/** Parses a d/m/yyyy or d/m/yy (20yy) date, optionally with a time, to YYYY-MM-DD; null if invalid. */
function toIsoDate(cell: string): string | null {
  const m = DATE_RE.exec(cell)
  if (!m) return null
  const d = parse(m[1], m[1].length - m[1].lastIndexOf('/') === 3 ? 'd/M/yy' : 'd/M/yyyy', new Date(2000, 0, 1))
  if (!isValid(d)) return null
  const year = d.getFullYear()
  return year >= MIN_YEAR && year <= MAX_YEAR ? format(d, 'yyyy-MM-dd') : null
}

const splitList = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean)

export function parseTab(csvText: string, tabName: string): ImportResult {
  const rows = Papa.parse<string[]>(csvText.replace(/^﻿/, ''), { skipEmptyLines: false }).data
  const warnings: ImportWarning[] = []
  const warn = (row: number, message: string) => warnings.push({ tab: tabName, row, message })

  const headerRow = rows.findIndex((r) => r.some((c) => c.trim().toLowerCase() === 'milestone'))
  if (headerRow < 0) {
    warn(0, 'No "Milestone" header found; tab skipped')
    return { milestones: [], warnings }
  }
  const header = rows[headerRow]
  const startCol = header.findIndex((c) => c.trim().toLowerCase() === 'milestone')

  const colOf = new Map<Field, number>()
  for (let c = startCol; c < header.length; c++) {
    const h = header[c].trim().toLowerCase()
    const match = h && COLUMNS.find(([prefix]) => h.startsWith(prefix))
    if (match && !colOf.has(match[1])) colOf.set(match[1], c)
  }

  const team = rows[0]?.[0]?.trim() || tabName
  const milestones: Milestone[] = []
  const seenKeys = new Map<string, number>()

  for (let i = headerRow + 1; i < rows.length; i++) {
    const row = i + 1
    const get = (f: Field) => {
      const c = colOf.get(f)
      return c === undefined ? '' : (rows[i][c] ?? '').trim()
    }
    const values = [...colOf.keys()].map(get)
    if (values.every((v) => v === '' || v.toUpperCase() === 'FALSE')) continue

    const title = get('title')
    if (!title) {
      warn(row, 'Row has content but no milestone title; skipped')
      continue
    }

    const date = (f: Field, label: string) => {
      const cell = get(f)
      if (!cell || NO_DATE.has(cell.toLowerCase())) return undefined
      const iso = toIsoDate(cell)
      if (iso === null) warn(row, `Unreadable ${label} "${cell}"${DATE_LIKE.test(cell) ? ' (invalid date, or outside 2026–2027)' : ''}`)
      return iso ?? undefined
    }

    const m: Milestone = {
      key: get('id') || `${team}:${title}`.toLowerCase().replace(/\s+/g, ' '),
      team,
      title,
      goal: date('goal', 'goal date'),
      deadline: date('deadline', 'deadline'),
      responsible: splitList(get('responsible')),
      done: get('done').toUpperCase() === 'TRUE',
      doneDate: date('doneDate', 'done date'),
      comment: get('comment') || undefined,
      dependsOn: splitList(get('dependsOn')),
      originalGoal: date('originalGoal', 'original goal'),
      source: { tab: tabName, row },
    }
    const relevance = get('relevance')
    if (RELEVANCE.includes(relevance)) m.relevance = relevance as Relevance
    else if (relevance) warn(row, `Unknown relevance "${relevance}"`)

    const n = (seenKeys.get(m.key) ?? 0) + 1
    seenKeys.set(m.key, n)
    if (n > 1) {
      warn(row, `Duplicate key "${m.key}"; using "${m.key}#${n}"`)
      m.key = `${m.key}#${n}`
    }

    // Drop undefined optional fields so results compare cleanly.
    for (const k of Object.keys(m) as (keyof Milestone)[]) if (m[k] === undefined) delete m[k]
    milestones.push(m)
  }
  return { milestones, warnings }
}
