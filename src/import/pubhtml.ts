import type { Sources } from './sheetData'

const IGNORED_TABS = ['deadline sorting']

/**
 * Build sources.json from a "Publish to web" page (`.../pubhtml`): one published-CSV URL per tab.
 * The page lists its tabs as `items.push({name: "Aero", ... gid: "328513047" ...})`.
 */
export function sourcesFromPubHtml(html: string, pubUrl: string): Sources {
  const base = pubUrl.replace(/\/pubhtml.*$/, '').replace(/\/$/, '')
  const tabs: Record<string, string> = {}
  for (const m of html.matchAll(/items\.push\(\{name: "((?:[^"\\]|\\.)*)"[^}]*?gid: "(\d+)"/g)) {
    const name = JSON.parse(`"${m[1]}"`) as string
    if (IGNORED_TABS.includes(name.trim().toLowerCase())) continue
    tabs[name] = `${base}/pub?gid=${m[2]}&single=true&output=csv`
  }
  return { tabs }
}
