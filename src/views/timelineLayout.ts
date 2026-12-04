/**
 * Greedy interval packing: process intervals by start; each goes into the lowest row whose
 * last end + gap <= its start. Returns the row index per interval, in input order.
 */
export function packRows(intervals: { start: number; end: number }[], gap: number): number[] {
  const order = intervals.map((_, i) => i).sort((a, b) => intervals[a].start - intervals[b].start)
  const rowEnds: number[] = []
  const rows: number[] = new Array(intervals.length)
  for (const i of order) {
    const { start, end } = intervals[i]
    let r = rowEnds.findIndex((e) => e + gap <= start)
    if (r === -1) r = rowEnds.length
    rowEnds[r] = end
    rows[i] = r
  }
  return rows
}
