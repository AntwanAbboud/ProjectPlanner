export type Relevance = 'Team' | 'Cross-team' | 'Car-critical'

export type Milestone = {
  key: string
  team: string
  title: string
  goal?: string // YYYY-MM-DD
  deadline?: string // YYYY-MM-DD
  responsible: string[]
  done: boolean
  doneDate?: string // YYYY-MM-DD
  comment?: string
  dependsOn: string[]
  relevance?: Relevance
  originalGoal?: string // YYYY-MM-DD
  source: { tab: string; row: number }
}

export type ImportWarning = { tab: string; row: number; message: string }
export type ImportResult = { milestones: Milestone[]; warnings: ImportWarning[] }
