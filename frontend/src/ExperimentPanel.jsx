import { useState } from 'react'
import { api, errorMessage, format, labels, methodStyle, payload, status } from './lab.js'
import { Replay } from './sheet.jsx'
import { Iterations, Table } from './Table.jsx'
import { Plot } from './Plot.jsx'
import { NumberInput } from './SolveForm.jsx'

function exportSweep(points) {
  const rows = points.map(({value, root, error}) =>
    [value, root, error].map((cell) => '"' + String(cell ?? '').replaceAll('"', '""') + '"').join(','),
  )
  const blob = new Blob([['Parameter,Root,Error', ...rows].join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'rootline-sweep.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function ExperimentPanel({ settings, spec, methods, onError, mode }) {
  const [method, setMethod] = useState('newton')
  const [parameter, setParameter] = useState(Object.keys(spec.parameters).at(-1))
  const [range, setRange] = useState(null)
  const [samples, setSamples] = useState(25)
  const [alternate,setAlternate]=useState('')
  const [trial,setTrial] = useState(null)
  const [fixed,setFixed] = useState(false)
  const [output, setOutput] = useState(null)
  const [busy, setBusy] = useState(false)
  const compareRoughness = mode === 'sweep' && settings.equation === 'colebrook' && parameter !== 'roughness'
  const parameterSpec = spec.parameters[parameter]
  const defaults = mode === 'sensitivity' ? spec.starts : [
    Math.max(parameterSpec.minimum, parameterSpec.default / 2),
    Math.min(parameterSpec.maximum, parameterSpec.default * 2 || parameterSpec.maximum),
  ]
  const [start, end] = range ?? defaults

  async function submit(event) {
    event.preventDefault()
    onError(null)
    setBusy(true)
    setOutput(null)
    setTrial(null)
    try {
      if (mode === 'demonstrations') {
        setOutput((await api.get('/demonstrations')).data)
      } else {
        const controls = payload(settings)
        const options = mode === 'sensitivity' ? { ...controls, method }
          : { equation: settings.equation, parameters: controls.parameters, parameter }
        const request = { ...options, start: Number(start), end: Number(end), samples: Number(samples) }
        const { data } = await api.post('/' + mode, request)
        if (compareRoughness && alternate !== '') {
          const { data: secondary } = await api.post('/sweep', {
            ...request,
            parameters: { ...request.parameters, roughness: Number(alternate) },
          })
          setOutput({ ...data, alternate: { roughness: alternate, points: secondary.points } })
        } else {
          setOutput(data)
        }
      }
    } catch (error) {
      onError(errorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return <section className="card wide"><h2>{labels[mode]}</h2>
    <form onSubmit={submit} className="experiment-form">
      {mode === 'sensitivity' && <label>Method<select disabled={busy} value={method} onChange={(event) => { setMethod(event.target.value); setOutput(null) }}>
        {['newton', 'secant', 'fixed_point'].map((key) => <option key={key} value={key}>{methods[key]}</option>)}
      </select></label>}
      {mode === 'sweep' && <label>Parameter<select disabled={busy} value={parameter} onChange={(event) => { setParameter(event.target.value); setRange(null); setOutput(null) }}>
        {Object.entries(spec.parameters).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}
      </select></label>}
      {compareRoughness && <label>Second roughness (m, optional)<input type="number" step="any" min="0" value={alternate} onChange={e=>setAlternate(e.target.value)} /></label>}
      {mode !== 'demonstrations' && <>
        <NumberInput label="Range start" value={start} onChange={(value) => setRange([value, end])} />
        <NumberInput label="Range end" value={end} onChange={(value) => setRange([start, value])} />
        <NumberInput label="Samples" value={samples} min={2} max={100} step={1} onChange={setSamples} />
      </>}
      <button disabled={busy}>{busy ? 'Running…' : mode === 'demonstrations' ? 'Show demonstrations' : 'Run experiment'}</button>
    </form>
    {output?.trials && <p>{output.trials.filter(t => t.converged).length} of {output.trials.length} starting points converged.</p>}
    {output?.trials && <><div className="outcome-strip">{output.trials.map((t,i)=><button key={i} title={'Start '+t.start} aria-label={'Replay starting value '+t.start} onClick={()=>setTrial(t)}>{t.converged?(t.warnings.some(w=>w.includes('reference root'))?'↷':'✓'):'×'} {t.iterations}</button>)}</div><Plot xTitle="Starting value" yTitle="Iterations" datasets={[{label:'Starting values',showLine:false,backgroundColor:methodStyle('bisection').borderColor,data:output.trials.map(t=>({x:t.start,y:t.iterations}))}]}/>{trial && <Replay key={trial.start} result={{...trial,method}} settings={{...payload(settings), starts:[trial.start,settings.starts[1]]}}/>}</>}
    {output?.trials && <Table headings={['Starting value', 'Outcome', 'Iterations', 'Root', 'Notes']}>
      {output.trials.map((trial, index) => <tr key={index}><td>{format(trial.start)}</td>
        <td className={trial.converged ? 'good' : 'bad'}>{status(trial)}</td><td>{trial.iterations}</td>
        <td>{format(trial.root)}</td><td>{trial.warnings.join(' ') || '—'}</td></tr>)}
    </Table>}
    {output?.points && <>
      <button className="text-action" onClick={() => exportSweep(output.points)}>Export sweep CSV</button>
      <Plot logarithmicY={output.logarithmic} xTitle={parameterSpec.label} yTitle={spec.unknown} logarithmicX={output.logarithmic}
        datasets={[{ label: spec.unknown, borderColor: methodStyle('bisection').borderColor, backgroundColor: methodStyle('bisection').borderColor,
          data: output.points.map((point) => ({ x: point.value, y: point.root })) }, ...(output.alternate?[{label:"Roughness "+output.alternate.roughness+" m",borderColor:methodStyle('newton').borderColor,borderDash:[8,4],data:output.alternate.points.map(p=>({x:p.value,y:p.root}))}]:[])]} />
      <Table headings={['Parameter value', 'Reference root', 'Error']}>{output.points.map((point, index) =>
        <tr key={index}><td>{format(point.value)}</td><td>{format(point.root)}</td><td>{point.error ?? '—'}</td></tr>)}</Table>
    </>}
    {Array.isArray(output) && <label><input type="checkbox" checked={fixed} onChange={e=>setFixed(e.target.checked)} />Replay with bracketed fix</label>}
    {Array.isArray(output) && output.map(demo => fixed && demo.fixed_result ? {...demo,result:demo.fixed_result} : demo).map((demo) => <details key={demo.name + fixed}>
      <summary>{demo.name}</summary><p>{demo.description} {demo.remedy}</p>
      <p>Starting value {demo.start} · {status(demo.result)}</p>
      {demo.result.warnings.map((warning) => <p className="notice" key={warning}>{warning}</p>)}
      {demo.result.rows.length > 0 && <><Replay result={demo.result} /><Iterations result={demo.result} /></>}
    </details>)}
  </section>
}
