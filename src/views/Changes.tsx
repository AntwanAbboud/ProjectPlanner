import type { Change, ChangeKind } from '../domain/diff'
import { formatDate } from '../domain/timeline'

type Props = { changes: Change[] | null; since?: string; onShow: (key: string) => void }

const LABEL: Record<ChangeKind, string> = { goal: 'Goal moved', deadline: 'Deadline moved', done: 'Newly done', added: 'Added', removed: 'Removed' }

const date = (d?: string) => (d ? formatDate(d) : '–')

function detail(c: Change): string {
  if (c.kind === 'goal' || c.kind === 'deadline') {
    const slip = c.days === undefined ? '' : ` (${c.days > 0 ? '+' : ''}${c.days} d)`
    return `${date(c.from)} → ${date(c.to)}${slip}`
  }
  return c.to ?? c.from ? date(c.to ?? c.from) : ''
}

export function Changes({ changes, since, onShow }: Props) {
  if (!changes) return <p className="empty">No earlier snapshot yet. Changes appear after the next weekly sync.</p>
  if (changes.length === 0) return <p className="empty">{`No changes since ${since ?? 'the previous snapshot'}.`}</p>
  return (
    <div>
      <p className="muted">{`${changes.length} changes since ${since ?? 'the previous snapshot'}`}</p>
      <ul className="list">
        {changes.map((c, i) => (
          <li key={`${c.key}:${c.kind}:${i}`}>
            <span className="sev" data-sev={c.kind === 'goal' || c.kind === 'deadline' ? (c.days && c.days > 0 ? 'medium' : 'low') : 'low'}>{LABEL[c.kind]}</span>
            <span className="conflict-text">
              <strong>{c.team}</strong> · {c.title} <span className="conflict-titles">{detail(c)}</span>
            </span>
            {c.kind !== 'removed' && <button onClick={() => onShow(c.key)}>Show on timeline</button>}
          </li>
        ))}
      </ul>
    </div>
  )
}
