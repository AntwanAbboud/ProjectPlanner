import type { SheetData } from './sheetData'

async function gunzipJson<T>(bytes: ArrayBuffer): Promise<T> {
  const stream = new ReadableStream<BufferSource>({
    start(c) {
      c.enqueue(new Uint8Array(bytes))
      c.close()
    },
  }).pipeThrough(new DecompressionStream('gzip'))
  return (await new Response(stream).json()) as T
}

/**
 * The newest snapshot taken on an earlier day than `fetchedAt`, i.e. what the data looked like
 * before the current one. Never throws: null when there is no history or anything fails.
 */
export async function loadBaseline(base: string, fetchedAt: string, fetchFn: typeof fetch = fetch): Promise<SheetData | null> {
  try {
    const dir = `${base}data/snapshots/`
    const idx = await fetchFn(`${dir}index.json`, { cache: 'no-store' })
    if (!idx.ok) return null
    const names = ((await idx.json()) as string[]).filter((n) => n.slice(0, 10) < fetchedAt.slice(0, 10)).sort()
    const name = names.at(-1)
    if (!name) return null
    const res = await fetchFn(`${dir}${name}`)
    return res.ok ? await gunzipJson<SheetData>(await res.arrayBuffer()) : null
  } catch {
    return null
  }
}
