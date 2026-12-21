import { Checks, BracketEditor, Sentence } from './sheet.jsx'
import { defaultSettings, methodStyle } from './lab.js'

export function NumberInput({ label, value, onChange, min, max, step = 'any' }) {
  return <label>{label}<input type="number" required value={value} min={min} max={max}
    step={step} onChange={(event) => onChange(event.target.value)} /></label>
}

export function SolveForm({ settings, setSettings, spec, methods, update, busy, onSubmit, onCancel, blueprint, showSolvers }) {
  const pair = (key, index, value) => update(key, settings[key].map((item, i) => i === index ? value : item))
  return (
<form className="card controls" id="comparison" onSubmit={onSubmit}>
          <fieldset disabled={busy}>
            <h2>{spec.name}</h2>
            <div className="formula"><strong>{spec.formula}</strong></div>
            <Sentence settings={settings} spec={spec} onChange={(key, value) => update('parameters', { ...settings.parameters, [key]: value })} />
            {showSolvers && <>
              <button type="button" className="text-action" onClick={() => setSettings(defaultSettings(settings.equation, spec, methods))}>Reset defaults</button><div className="methods-heading"><h3>Solvers</h3><span>{settings.methods.length} selected</span></div>
              <div className="checks">{Object.entries(methods).map(([key, name]) => <label key={key}
                style={{ '--method-color': methodStyle(key, blueprint).borderColor }}>
                <input type="checkbox" checked={settings.methods.includes(key)} onChange={(event) => update('methods',
                  event.target.checked ? [...settings.methods, key] : settings.methods.filter((method) => method !== key))} />{name}
              </label>)}</div>
              <Checks settings={settings} onBracket={value => update('bracket', value)} /><details className="solver-settings" onInvalidCapture={(event) => { event.currentTarget.open = true }}>
                <summary>Advanced solver settings</summary>
                <BracketEditor settings={settings} onChange={value=>update('bracket',value)} />
                <div className="input-grid">
                <NumberInput label="Bracket start" value={settings.bracket[0]} onChange={(value) => pair('bracket', 0, value)} />
                <NumberInput label="Bracket end" value={settings.bracket[1]} onChange={(value) => pair('bracket', 1, value)} />
                <NumberInput label="First guess" value={settings.starts[0]} onChange={(value) => pair('starts', 0, value)} />
                <NumberInput label="Second guess" value={settings.starts[1]} onChange={(value) => pair('starts', 1, value)} />
                <NumberInput label="Tolerance" value={settings.tolerance} min={1e-14} max={0.1} onChange={(value) => update('tolerance', value)} />
                <NumberInput label="Max iterations" value={settings.max_iterations} min={1} max={1000} step={1} onChange={(value) => update('max_iterations', value)} />
                </div>
              </details>
              <button type="submit" className="run" disabled={busy}>{busy ? 'Running comparison…' : 'Compare methods'}<span aria-hidden="true">→</span></button>
            </>}
          </fieldset>{busy && <button type="button" onClick={onCancel}>Cancel request</button>}
        </form>
  )
}
