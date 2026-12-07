// Dev-only: bundles the real fixtures. Imported dynamically behind import.meta.env.DEV, so it never ships.
import { parseTabs } from './import/parseTabs'

const files = import.meta.glob('/test_milestones/*.csv', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export const loadSampleData = () =>
  parseTabs(Object.entries(files).map(([path, text]) => ({ name: path.split('/').pop()!, text })))
