import type { Summary } from '../domain/summary'

type Tile = 'due' | 'moved' | 'pastGoal' | 'overdue' | 'conflicts'
type Props = { summary: Summary; onPick: (tile: Tile) => void }

export function SummaryStrip({ summary, onPick }: Props) {
  const tiles: { id: Tile; icon: string; value: number | null; label: string; alert?: 'red' | 'amber'; hint?: string }[] = [
    { id: 'due', icon: '◷', value: summary.dueThisWeek, label: 'due this week' },
    { id: 'moved', icon: '⇄', value: summary.moved, label: 'moved since last import', hint: 'Goal or deadline changed since the previous weekly snapshot' },
    { id: 'conflicts', icon: '⚠', value: summary.conflicts, label: 'conflicts', alert: 'amber' },
    { id: 'pastGoal', icon: '●', value: summary.pastGoal, label: 'past goal', alert: 'amber', hint: 'Past the goal date, hard deadline not yet reached' },
    { id: 'overdue', icon: '●', value: summary.overdue, label: 'overdue', alert: 'red', hint: 'Past the hard deadline (and the goal)' },
  ]
  return (
    <div className="summary">
      {tiles.map(({ id, icon, value, label, alert, hint }) => {
        const shown = value ?? '–'
        return (
          <button
            key={id}
            type="button"
            className="tile"
            data-alert={alert && value ? alert : undefined}
            aria-label={`${shown} ${label}`}
            disabled={id === 'moved' && value === null}
            title={id === 'moved' && value === null ? 'Available once there is an earlier snapshot' : hint}
            onClick={id === 'moved' && value === null ? undefined : () => onPick(id)}
          >
            <span aria-hidden="true" className="tile-icon">{icon}</span>
            <span className="tile-value">{shown}</span>
            <span className="tile-label">{label}</span>
          </button>
        )
      })}
    </div>
  )
}
