import type { Summary } from '../domain/summary'

type Tile = 'due' | 'overdue' | 'conflicts'
type Props = { summary: Summary; onPick: (tile: Tile) => void }

export function SummaryStrip({ summary, onPick }: Props) {
  const tiles: { id: Tile | 'moved'; icon: string; value: number | null; label: string; alert?: 'red' | 'amber' }[] = [
    { id: 'due', icon: '◷', value: summary.dueThisWeek, label: 'due this week' },
    { id: 'moved', icon: '⇄', value: summary.moved, label: 'moved since last import' },
    { id: 'conflicts', icon: '⚠', value: summary.conflicts, label: 'conflicts', alert: 'amber' },
    { id: 'overdue', icon: '●', value: summary.overdue, label: 'overdue', alert: 'red' },
  ]
  return (
    <div className="summary">
      {tiles.map(({ id, icon, value, label, alert }) => {
        const shown = value ?? '–'
        return (
          <button
            key={id}
            type="button"
            className="tile"
            data-alert={alert && value ? alert : undefined}
            aria-label={`${shown} ${label}`}
            disabled={id === 'moved'}
            title={id === 'moved' ? 'Available after the next import' : undefined}
            onClick={id === 'moved' ? undefined : () => onPick(id)}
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
