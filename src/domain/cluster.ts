/** Chain items whose x is closer than minGap to the previous one into clusters (x = mean). */
export function clusterByX(
  items: { id: string; x: number }[],
  minGap: number,
): { ids: string[]; x: number }[] {
  const groups: { id: string; x: number }[][] = []
  for (const it of [...items].sort((a, b) => a.x - b.x)) {
    const last = groups[groups.length - 1]
    if (last && it.x - last[last.length - 1].x < minGap) last.push(it)
    else groups.push([it])
  }
  return groups.map((g) => ({ ids: g.map((i) => i.id), x: g.reduce((s, i) => s + i.x, 0) / g.length }))
}
