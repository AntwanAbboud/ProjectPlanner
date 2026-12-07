import type { ImportResult } from '../domain/types'

export function ImportSummary({ result }: { result: ImportResult }) {
  const counts = new Map<string, number>()
  for (const m of result.milestones) counts.set(m.team, (counts.get(m.team) ?? 0) + 1)
  const { warnings } = result

  return (
    <section className="panel">
      <h2>Import summary</h2>
      <table className="table">
        <thead>
          <tr>
            <th>Team</th>
            <th className="num">Milestones</th>
          </tr>
        </thead>
        <tbody>
          {[...counts].map(([team, count]) => (
            <tr key={team}>
              <td>{team}</td>
              <td className="num">{count}</td>
            </tr>
          ))}
          <tr className="total">
            <th>Total</th>
            <td className="num">{result.milestones.length}</td>
          </tr>
        </tbody>
      </table>
      {warnings.length > 0 && (
        <details className="panel">
          <summary><h3>{`Warnings (${warnings.length})`}</h3></summary>
          <ul>
            {warnings.map((w, i) => (
              <li key={i}>{`${w.tab} row ${w.row}: ${w.message}`}</li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}
