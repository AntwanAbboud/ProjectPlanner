import type { ImportResult, ImportWarning } from '../domain/types'
import { parseTabs } from './parseTabs'

export type Sources = { tabs: Record<string, string> }
export type SheetData = ImportResult & { fetchedAt: string }

const FETCH_FAILED = 'Could not fetch'

/** Fetch every published tab CSV and parse it. Never throws: failures become warnings. */
export async function fetchSheet(
  sources: Sources,
  fetchFn: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): Promise<SheetData> {
  const warnings: ImportWarning[] = []
  const files = await Promise.all(
    Object.entries(sources.tabs).map(async ([tab, url]) => {
      try {
        const res = await fetchFn(url, { cache: 'no-store' })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return { name: `${tab}.csv`, text: await res.text() }
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e)
        warnings.push({ tab, row: 0, message: `${FETCH_FAILED} ${tab}: ${reason}` })
        return null
      }
    }),
  )
  const parsed = parseTabs(files.filter((f) => f !== null))
  return { fetchedAt: now().toISOString(), milestones: parsed.milestones, warnings: [...warnings, ...parsed.warnings] }
}

export function sameContent(a: SheetData, b: SheetData): boolean {
  return JSON.stringify([a.milestones, a.warnings]) === JSON.stringify([b.milestones, b.warnings])
}

/** True when there are tabs to fetch and every one of them failed to fetch. */
export function allFailed(sources: Sources, data: SheetData): boolean {
  const tabs = Object.keys(sources.tabs)
  if (tabs.length === 0) return false
  const failed = new Set(data.warnings.filter((w) => w.message.startsWith(FETCH_FAILED)).map((w) => w.tab))
  return tabs.every((t) => failed.has(t))
}
