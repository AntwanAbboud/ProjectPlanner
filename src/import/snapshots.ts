import { gunzipSync, gzipSync } from 'node:zlib'
import type { SheetData } from './sheetData'

/** File name of the snapshot taken at `fetchedAt` (ISO timestamp): one per day, later runs overwrite. */
export const snapshotName = (fetchedAt: string): string => `${fetchedAt.slice(0, 10)}.json.gz`

export const packSnapshot = (data: SheetData): Buffer => gzipSync(JSON.stringify(data), { level: 9 })

export const unpackSnapshot = (buf: Uint8Array): SheetData => JSON.parse(gunzipSync(buf).toString('utf8'))

/** Sorted, de-duplicated list of snapshot file names; static hosting can't list a folder, so the app reads this. */
export const addToIndex = (index: string[], name: string): string[] => [...new Set([...index, name])].sort()
