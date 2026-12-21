import { useEffect, useState } from 'react'

const sentences = {
  colebrook: ['A pipe of diameter ', ' m has roughness ', ' m at Reynolds number ', '.'],
  kepler: ['An orbit has mean anomaly ', ' rad and eccentricity ', '.'],
  van_der_waals: ['A gas at ', ' Pa and ', ' K has attraction constant ', ' Pa·m⁶/mol² and excluded volume ', ' m³/mol.'],
  manning: ['A rectangular channel carries ', ' m³/s across a width of ', ' m with roughness ', ' and slope ', ' m/m.'],
}

export function Sentence({ settings, spec, onChange }) {
  const [touched,setTouched]=useState({})
  const words = sentences[settings.equation]
  return <div className="sentence">{Object.entries(spec.parameters).map(([key, item], i) =>
    <span key={key}>{words[i]}<label><span className="sr-only">{item.label}</span><input type="number" step="any" required
      aria-describedby={touched[key] ? key+'-range' : undefined} onBlur={()=>setTouched({...touched,[key]:true})} min={item.minimum} max={item.maximum} value={settings.parameters[key]}
      onChange={e => onChange(key, e.target.value)} /></label></span>)}{words.at(-1)}{Object.entries(spec.parameters).filter(([key])=>touched[key]).map(([key,item])=><small key={key} id={key+'-range'} className={settings.parameters[key]==='' || +settings.parameters[key]<item.minimum || +settings.parameters[key]>item.maximum?'bad':''}>{item.label} range {item.minimum}–{item.maximum} {item.unit}</small>)}</div>
}

const notes = {
  bisection: ['(a + b) / 2', 'Halve a sign-changing interval and keep the half containing the root. It steadily narrows the bracket, even with a poor starting estimate.'],
  regula_falsi: ['a − f(a)(b − a)/(f(b) − f(a))', 'Use the intercept of the chord across the bracket. A nearly stationary endpoint can slow convergence.'],
  fixed_point: ['xₙ₊₁ = φ(xₙ)', 'Repeatedly evaluate a rearranged equation. A local slope magnitude below one favors convergence.'],
  newton: ['xₙ₊₁ = xₙ − f(xₙ)/f′(xₙ)', 'Follow the tangent to the horizontal axis. Convergence can be quadratic near a simple root, while a nearly flat tangent can produce a large step.'],
  secant: ['xₙ − f(xₙ)(xₙ − xₙ₋₁)/(f(xₙ) − f(xₙ₋₁))', 'Estimate a slope from two successive points. Nearly equal residuals make the update unstable.'],
  hybrid: ['Bisection → Newton', 'Narrow the bracket first, then attempt Newton steps inside it. Fall back to the midpoint when a proposed step is unsuitable.'],
}
export function Learn({ methods }) {
  const [sample,setSample]=useState(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({equation:'kepler'}),signal:controller.signal})
      .then(response=>{if(!response.ok) throw new Error('Example unavailable.');return response.json()}).then(setSample)
      .catch(e=>{if(e.name!=='AbortError')setError(e.message)})
    return ()=>controller.abort()
  },[])
  return <section className="card"><h2>Comparing Numerical Methods for a Real Engineering Equation</h2>
    <p>Numerical Analysis Lab · Bahria University Karachi</p>{error && <p role="alert">{error}</p>}
    {Object.entries(methods).map(([key,name]) => <details key={key}><summary>{name}</summary><p>{notes[key][1]}</p><code>{notes[key][0]}</code>{sample && <Replay result={sample.results.find(r=>r.method===key)} settings={sample.settings}/>}</details>)}</section>
}

export function Replay({ result, settings }) {
  const [step,setStep] = useState(0)
  const [playing,setPlaying] = useState(false)
  const [speed,setSpeed] = useState(1)
  const rows = result.rows
  useEffect(() => {
    if (!playing || step >= rows.length - 1) return
    const timer = setTimeout(() => setStep(step + 1), 700 / speed)
    return () => clearTimeout(timer)
  }, [playing, step, speed, rows.length])
  const row = rows[step]
  if (!row) return <p>{result.warnings.join(' ') || 'No iterations recorded.'}</p>
  const values = rows.flatMap(r => [r.x_n,r.x_next])
  const min = Math.min(...values), max = Math.max(...values)
  const px = x => 35 + (max === min ? 0.5 : (x-min)/(max-min))*530
  const index = Math.min(step, rows.length - 1)
  return <div className="replay">{settings ? <Geometry result={result} step={step} settings={settings}/> : <svg viewBox="0 0 600 110" role="img" aria-label={'Estimate moving from '+row.x_n+' to '+row.x_next}>
    <path d="M20 66H580" stroke="currentColor" /><line x1={px(row.x_n)} y1="38" x2={px(row.x_next)} y2="66" stroke="var(--action)" strokeWidth="3" />
    <circle cx={px(row.x_n)} cy="38" r="5" fill="var(--action)" /><circle cx={px(row.x_next)} cy="66" r="6" fill="#F2D84B" stroke="currentColor"/>
    <text x="20" y="95" fill="currentColor">{min.toPrecision(5)}</text><text x="580" y="95" textAnchor="end" fill="currentColor">{max.toPrecision(5)}</text></svg>}
    <p>Iteration {row.n} · {row.x_n.toPrecision(8)} → {row.x_next.toPrecision(8)}</p>
    <input aria-label="Iteration" type="range" min="0" max={rows.length-1} value={index} onChange={e => {setPlaying(false);setStep(+e.target.value)}} />
    <div className="sheet-tabs"><button onClick={() => {if(index === rows.length-1){setStep(0);setPlaying(true)}else setPlaying(!playing)}}>{playing && index < rows.length-1 ? 'Pause' : 'Play'}</button>
    <button disabled={index === rows.length-1} onClick={() => {setPlaying(false);setStep(index+1)}}>Step</button><select aria-label="Replay speed" value={speed} onChange={e => setSpeed(+e.target.value)}>{[0.5,1,2].map(n=><option key={n} value={n}>{n}×</option>)}</select></div></div>
}
export function equationFunctions(key, inputs) {
  const p = Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,Number(v)]))
  if (key === 'colebrook') {
    const term = x => -2*Math.log10(p.roughness/(3.7*p.diameter)+2.51/(p.reynolds*Math.sqrt(x)))
    return { f:x=>1/Math.sqrt(x)-term(x), phi:x=>term(x)**-2, bounds:[1e-6,1] }
  }
  if (key === 'kepler') {
    const phi = x => p.mean_anomaly+p.eccentricity*Math.sin(x)
    return { f:x=>x-phi(x), phi, bounds:[p.mean_anomaly-1,p.mean_anomaly+1] }
  }
  if (key === 'van_der_waals') {
    const rt=8.314462618*p.temperature
    return { f:x=>(p.pressure+p.a/x**2)*(x-p.b)/rt-1, phi:x=>p.b+rt/(p.pressure+p.a/x**2), bounds:[p.b*(1+1e-12),p.b+2*rt/p.pressure] }
  }
  const scale=p.discharge*p.roughness/(p.width*Math.sqrt(p.slope))
  const radius=x=>p.width/(p.width/x+2)
  return {f:x=>x*radius(x)**(2/3)/scale-1,phi:x=>(p.discharge*p.roughness/Math.sqrt(p.slope))**0.6*(p.width+2*x)**0.4/p.width,bounds:[1e-18,Math.max(p.width,2*scale/(p.width/3)**(2/3))]}
}

export function Checks({settings,onBracket}) {
  const model=equationFunctions(settings.equation,settings.parameters)
  const [a,b]=settings.bracket.map(Number)
  const x=Number(settings.starts[0]), h=1e-6*Math.max(Math.abs(x),0.001)
  const slope=Math.abs((model.phi(x+h)-model.phi(x-h))/(2*h))
  const bracketed=settings.methods.some(key=>['bisection','regula_falsi','hybrid'].includes(key))
  const valid=a<b && model.f(a)*model.f(b)<=0
  return <div className="checks-summary" aria-live="polite">
    {bracketed && <p>{valid?'✓ Bracket contains a sign change or endpoint root.':'× No valid sign change.'} {!valid && <button type="button" onClick={()=>onBracket(model.bounds)}>Find a bracket</button>}</p>}
    {settings.methods.includes('fixed_point') && <p>|φ′(x₀)| = {Number.isFinite(slope)? slope.toPrecision(3):'undefined'} · {slope<1?'locally contracting':'convergence uncertain'}</p>}
  </div>
}

export function Geometry({result,step,settings}) {
  const model=equationFunctions(settings.equation,settings.parameters)
  const r=result.rows[step], method=result.method
  let [a,b]=settings.bracket
  const bracketed=['hybrid','regula_falsi','bisection'].includes(method)
  if(bracketed) for(const prior of result.rows.slice(0,step)) {
    if(Math.sign(model.f(a))!==Math.sign(prior.f_x_next)) b=prior.x_next
    else a=prior.x_next
  }
  const fixed=method==='fixed_point'
  const previous=step?result.rows[step-1].x_n:settings.starts[0]
  const points=bracketed?[a,b,r.x_next]:[r.x_n,r.x_next,...(method==='secant'?[previous]:[])]
  const low=Math.min(...points), high=Math.max(...points)
  const padding=Math.max((high-low)*0.14,Math.abs(low)*1e-12,1e-15)
  const lo=low-padding, hi=high+padding
  const fun=fixed?model.phi:model.f
  const curve=Array.from({length:121},(_,i)=>{const x=lo+(hi-lo)*i/120;return [x,fun(x)]}).filter(v=>Number.isFinite(v[1]))
  const ys=curve.map(v=>v[1]).concat(fixed?[lo,hi]:[0])
  const bottom=Math.min(...ys),top=Math.max(...ys)
  const X=x=>32+(x-lo)/(hi-lo)*536
  const Y=y=>180-(y-bottom)/(top-bottom||1)*150
  const mid=a+(b-a)/2
  const kind=method==='hybrid'?(r.x_next===mid?'bisection':'newton'):method
  let chord=[[r.x_n,r.f_x_n],[r.x_next,0]]
  if(kind==='regula_falsi') chord=[[a,model.f(a)],[b,model.f(b)]]
  if(kind==='secant') chord=[[previous,model.f(previous)],[r.x_n,r.f_x_n],[r.x_next,0]]
  if(kind==='bisection') chord=[[r.x_next,bottom],[r.x_next,top]]
  if(fixed) chord=[[r.x_n,r.x_n],[r.x_n,r.x_next],[r.x_next,r.x_next]]
  const poly=arr=>arr.map(([x,y])=>X(x)+','+Y(y)).join(' ')
  return <svg viewBox="0 0 600 216" role="img" aria-label={kind+' construction for iteration '+r.n}>
    <polyline points={poly(fixed?[[lo,lo],[hi,hi]]:[[lo,0],[hi,0]])} stroke="currentColor" fill="none"/>
    <polyline points={poly(curve)} stroke="var(--action)" fill="none" strokeWidth="2"/>
    <polyline points={poly(chord)} stroke="var(--danger)" strokeDasharray="6 3" fill="none" strokeWidth="2"/>
    <circle cx={X(r.x_next)} cy={Y(fixed?r.x_next:0)} r="5" fill="#F2D84B" stroke="currentColor"/>
    <text x="24" y="204" fill="currentColor">{low.toPrecision(6)}</text><text x="575" y="204" textAnchor="end" fill="currentColor">{kind} · {high.toPrecision(6)}</text></svg>
}
export function BracketEditor({settings,onChange}) {
  const model=equationFunctions(settings.equation,settings.parameters)
  const [a,b]=settings.bracket.map(Number)
  const limits=[Math.min(a,b,model.bounds[0]),Math.max(a,b,model.bounds[1])]
  const range=limits[1]-limits[0] || 1
  const x=v=>24+552*(v-limits[0])/range
  const change=(i,value)=>onChange(i===0?[Math.min(value,b-range*1e-9),b]:[a,Math.max(value,a+range*1e-9)])
  return <svg className="bracket-editor" viewBox="0 0 600 74" role="group" aria-label="Adjust bracket endpoints">
    <line x1="24" x2="576" y1="38" y2="38" stroke="currentColor"/><line x1={x(a)} x2={x(b)} y1="38" y2="38" stroke="var(--action)" strokeWidth="5"/>
    {[a,b].map((v,i)=><g key={i} role="slider" aria-label={i?'Right endpoint':'Left endpoint'} aria-valuemin={limits[0]} aria-valuemax={limits[1]} aria-valuenow={v} tabIndex="0"
      onPointerDown={e=>e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId)){const box=e.currentTarget.ownerSVGElement.getBoundingClientRect();const t=((e.clientX-box.left)/box.width*600-24)/552;change(i,limits[0]+Math.max(0,Math.min(1,t))*range)}}}
      onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();change(i,v+(e.key==='ArrowLeft'?-1:1)*range/100)}}}>
      <rect x={x(v)-10} y="19" width="20" height="38" fill="var(--action)"/><text x={x(v)} y="43" textAnchor="middle" fill="var(--on-action)">{i?'b':'a'}</text></g>)}</svg>
}

