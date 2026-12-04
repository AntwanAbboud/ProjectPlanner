/** Okabe-Ito (colour-blind safe) extended with four more distinct hues. */
const PALETTE = [
  '#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00',
  '#CC79A7', '#44AA99', '#882255', '#332288', '#999933', '#777777',
]
const KNOWN = [
  'Organisation', 'Aero', 'Chassis', 'Driverless', 'Electronics', 'Packaging',
  'HR', 'BAM', 'Logistics', 'Internal Systems', 'Production', 'Vehicle Dynamics',
]

export function teamColor(team: string): string {
  const i = KNOWN.indexOf(team)
  if (i >= 0) return PALETTE[i]
  let h = 0
  for (const ch of team) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}
