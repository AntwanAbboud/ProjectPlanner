import type { ImportResult } from '../domain/types'
import { parseTab } from './parseTab'

const IGNORED_TABS = ['Deadline sorting']

/** "dir/Milestones ER27 - Aero.csv" -> "Aero" */
export function tabNameFromFilename(filename: string): string {
  return filename
    .replace(/^.*[\\/]/, '')
    .replace(/\.csv$/i, '')
    .replace(/^Milestones? ER27 - /, '')
    .trim()
}

export function parseTabs(
  files: { name: string; text: string }[],
  opts: { includeIgnored?: boolean } = {},
): ImportResult {
  const result: ImportResult = { milestones: [], warnings: [] }
  for (const file of files) {
    const tab = tabNameFromFilename(file.name)
    if (!opts.includeIgnored && IGNORED_TABS.includes(tab)) continue
    const { milestones, warnings } = parseTab(file.text, tab)
    result.milestones.push(...milestones)
    result.warnings.push(...warnings)
  }
  return result
}
