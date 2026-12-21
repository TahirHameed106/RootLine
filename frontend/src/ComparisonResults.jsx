import { useState } from 'react'
import { format, methodStyle, status } from './lab.js'
import { Replay } from './sheet.jsx'
import { Iterations, Table } from './Table.jsx'
import { Plot } from './Plot.jsx'

const thresholds = ['0.001', '1e-06', '1e-09']

export function ComparisonResults({ run, methods, equation, busy, precision, setPrecision, blueprint }) {
  const [view, setView] = useState('Convergence')
  const [selected, setSelected] = useState('')
  if (!run) return <section className="card convergence-card">
    <div className="card-heading"><div><h2>Convergence</h2><p>{equation.name} · Error by iteration</p></div></div>
    <div className="plot-empty">
      <span className="axis-y" aria-hidden="true">Error</span>
      <div className="plot-grid" aria-hidden="true" />
      <span className="axis-x" aria-hidden="true">Iteration</span>
      <div className="plot-message">
        <h3>{busy ? 'Running comparison' : 'Ready to compare'}</h3>
        <p>{busy ? 'Calculating the reference root and solver traces…' : 'Run the selected solvers to plot their errors and see how quickly they converge.'}</p>
      </div>
    </div>
  </section>
  const selectedResult = run.results.find((result) => result.method === selected) ?? run.results[0]
  const errorUnit = run.reference ? 'True relative error (%)' : 'Absolute error'
  const converged = run.results.filter((result) => result.converged)
  const fastest = converged.length ? Math.min(...converged.map((result) => result.iterations)) : null
  const datasets = run.results.map((result) => {
    return { label: methods[result.method], ...methodStyle(result.method, blueprint), pointRadius: 2,
      data: result.rows.filter((row) => row.true_error != null).map((row) => ({ x: row.n, y: row.true_error || 1e-14, exact:row.true_error===0, estimate:row.x_next })) }
  })
  return <>
    <section className="card convergence-card">
      <div className="card-heading"><div><h2>Convergence</h2><p>{equation.name} · Error by iteration</p></div>
        <a className="button secondary" href={'/api/runs/' + run.id + '/csv'}>Export CSV</a></div>
      <div aria-live="polite" className="answer"><small>{equation.unknown} · Reference root</small><strong>{Number(run.reference.toPrecision(precision)).toString()}</strong><button type="button" className="text-action" onClick={() => navigator.clipboard.writeText(String(run.reference))}>Copy</button><label>Significant figures<select aria-label="Significant figures" value={precision} onChange={e=>setPrecision(+e.target.value)}>{[4,6,8,10,12,15].map(n=><option key={n}>{n}</option>)}</select></label></div>
      <p>{converged.length} of {run.results.length} methods converged. {fastest != null && methods[converged.find(r => r.iterations === fastest).method] + ' reached tolerance in ' + fastest + ' iterations.'}</p>
      {run.results.filter(r=>!r.converged).map(r=><p className="notice" role="status" key={r.method}>{methods[r.method]} · {r.warnings.join(' ') || 'Tolerance was not reached within the iteration limit.'}</p>)}
      <div className="sheet-tabs">{['Convergence','Path to root','Iterations'].map(v => <button aria-pressed={view === v} onClick={() => setView(v)} key={v}>{v}</button>)}</div>
      {view !== 'Convergence' && <><label>Method<select value={selectedResult.method} onChange={e => setSelected(e.target.value)}>{run.results.map(r => <option value={r.method} key={r.method}>{methods[r.method]}</option>)}</select></label>{view === 'Path to root' ? <Replay settings={run.settings} key={run.id + selected} result={selectedResult} /> : <Iterations result={selectedResult} />}</>}
      {view === 'Convergence' && (datasets.some((dataset) => dataset.data.length) ? <Plot datasets={datasets} xTitle="Iteration" yTitle={errorUnit} logarithmicY />
        : <p>No iterations to plot. Review the solver warnings below.</p>)}
    </section>
    <section className="card"><h2>Method results</h2><p>Thresholds use the residual and scaled step tolerance. True relative error is reported in percent.</p>
      <Table headings={['Method', 'Outcome', 'Root', 'Residual', errorUnit, 'Iterations', 'Order', '10⁻³', '10⁻⁶', '10⁻⁹']}>
        {run.results.map((result) => <tr key={result.method}><th scope="row">{methods[result.method]}</th>
          <td className={result.converged ? 'good' : 'bad'}>{status(result)}</td>
          <td>{format(result.root)}</td><td>{format(result.residual)}</td><td>{format(result.rows.at(-1)?.true_error)}</td>
          <td>{result.iterations}</td><td>{format(result.order)}</td>
          {thresholds.map((threshold) => <td key={threshold}>{result.thresholds[threshold] ?? '—'}</td>)}</tr>)}
      </Table>
    </section>
    <section className="card"><h2>Iteration logs</h2>
      {run.results.map((result) => <details key={result.method}><summary>{methods[result.method]} <span>{result.iterations} iterations</span></summary>
        {result.warnings.map((warning) => <p className="notice" key={warning}>{warning}</p>)}
        {result.rows.length > 0 && <Iterations result={result} />}
      </details>)}
    </section>
  </>
}
