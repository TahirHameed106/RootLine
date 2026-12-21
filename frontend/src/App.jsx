import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import logo from './rootline-logo.svg'
import { Learn } from './sheet.jsx'
import { Table } from './Table.jsx'
import { SolveForm } from './SolveForm.jsx'
import { ComparisonResults } from './ComparisonResults.jsx'
import { ExperimentPanel } from './ExperimentPanel.jsx'
import { api, currentSection, defaultSettings, errorMessage, format, labels, payload, sectionPath } from './lab.js'

const equationSymbols = { colebrook: 'f', kepler: 'E', van_der_waals: 'V', manning: 'y' }

export function App() {
  const [menu,setMenu] = useState(false)
  const [precision,setPrecision] = useState(8)
  const abortRun=useRef(null)
  const [compareIds,setCompareIds]=useState([])
  const [pairResults,setPairResults]=useState([])
  const [blueprint, setBlueprint] = useState(localStorage.getItem('rootline-theme') === 'blueprint')
  const deletion = useRef(null)
  const [removed, setRemoved] = useState(null)
  const [descending,setDescending] = useState(true)
  const [filter,setFilter] = useState('')
  function removeRun(item) {
    setRemoved(item)
    deletion.current = setTimeout(async () => {
      try {
        await api.delete('/runs/' + item.id)
        setHistory(items => items?.filter(r => r.id !== item.id))
        setCompareIds(ids => ids.filter(id => id !== item.id))
        setPairResults(results => results.some(run => run.id === item.id) ? [] : results)
      } catch (e) { setError(errorMessage(e)) }
      finally { setRemoved(null) }
    },6000)
  }
  const [query, setQuery] = useState('')
  useEffect(() => { document.documentElement.dataset.theme = blueprint ? 'blueprint' : 'pad'; localStorage.setItem('rootline-theme', document.documentElement.dataset.theme) }, [blueprint])
  const [catalog, setCatalog] = useState(null)
  const [settings, setSettings] = useState(null)
  const [tab, setTab] = useState(currentSection)
  const [run, setRun] = useState(null)
  const [history, setHistory] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get('/equations').then(({ data }) => {
      setCatalog(data)
      setSettings(defaultSettings('colebrook', data.equations.colebrook, data.methods))
      const savedId = new URLSearchParams(location.search).get('run'); if (savedId) openRun(savedId)
    }).catch((failure) => setError(errorMessage(failure)))
  }, [])

  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }))
  const selectEquation = (key) => {
    if (key === settings.equation) return
    setSettings(defaultSettings(key, catalog.equations[key], catalog.methods))
    setRun(null)
    setError(null)
  }

  useEffect(() => { if (tab === 'history') api.get('/runs').then(r => setHistory(r.data)).catch(e => setError(errorMessage(e))) }, [tab])
  useEffect(() => { const back = () => setTab(currentSection()); window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back) }, [])
  function navigate(next) {
    setMenu(false)
    setError(null)
    setTab(next)
    window.history.pushState(null, '', sectionPath(next))
  }

  async function runComparison(event) {
    event.preventDefault()
    if (!settings.methods.length) { setError('Select at least one method.'); return }
    setBusy(true)
    setError(null)
    const controller = new AbortController()
    abortRun.current = controller
    try {
      const { data } = await api.post('/runs', payload(settings), { signal: controller.signal })
      setRun(data)
      window.history.replaceState(null, '', '/?run=' + data.id)
    } catch (failure) {
      if (!axios.isCancel(failure)) setError(errorMessage(failure))
    } finally {
      setBusy(false)
      abortRun.current = null
    }
  }

  async function openRun(id) {
    setBusy(true)
    setError(null)
    try {
      const { data } = await api.get('/runs/' + id)
      setRun(data)
      setSettings({ ...data.settings, equation: data.equation })
      navigate('compare')
      window.history.replaceState(null,'','/?run='+data.id)
    } catch (failure) { setError(errorMessage(failure)) }
    finally { setBusy(false) }
  }

  useEffect(()=>{
    const shortcut=e=>{if(tab==='compare' && !busy && e.ctrlKey && e.key==='Enter'){e.preventDefault();document.getElementById('comparison')?.requestSubmit()}}
    window.addEventListener('keydown',shortcut)
    return ()=>window.removeEventListener('keydown',shortcut)
  },[tab,busy])
  const spec = catalog?.equations[settings?.equation]
  return <>
    <header className="topbar"><div className="shell brand-row"><span className="brand"><img src={logo} width="38" height="38" alt="" />Rootline</span>
      <button className="menu-button" aria-expanded={menu} onClick={()=>setMenu(!menu)}>Menu</button><nav data-open={menu} aria-label="Lab sections">{Object.entries(labels).map(([key, label]) =>
        <button key={key} type="button" className={tab === key ? 'active' : ''}
          aria-current={tab === key ? 'page' : undefined} disabled={busy} onClick={() => navigate(key)}>{label}</button>)}</nav><button className="theme" aria-pressed={blueprint} onClick={() => {document.documentElement.dataset.theme=blueprint?'pad':'blueprint';setBlueprint(!blueprint)}}>Blueprint</button></div></header>
    <main className="shell">{removed && <div className="notice" role="status">Removing run {removed.id}. <button onClick={() => {clearTimeout(deletion.current);setRemoved(null)}}>Undo</button></div>}
      <div className="intro"><h1>{tab === 'compare' ? 'Engineering calculation sheet' : labels[tab]}</h1></div>
      {tab === 'learn' && <Learn methods={catalog?.methods || {}} />}
      {error && <p role="alert" className="notice">{error} {error === 'Sign in to access Rootline.'
        ? <a className="button" href={'/api/sign-in?next=' + encodeURIComponent(location.pathname + location.search)}>Sign in</a>
        : <button onClick={()=>window.location.reload()}>Retry</button>}</p>}
      {!spec && !error && <p role="status">Loading equations…</p>}
      {spec && !['history','learn'].includes(tab) && <>
      <div hidden={tab==='demonstrations'} className="equation-picker" role="group" aria-label="Engineering equation">
        {Object.entries(catalog.equations).map(([key, item]) => <button
          type="button" key={key} className="equation-option" aria-pressed={key === settings.equation}
          disabled={busy} onClick={() => selectEquation(key)}>
          <span className="equation-symbol" aria-hidden="true">{equationSymbols[key]}</span>
          <span className="equation-description"><strong>{item.name}</strong><small>{item.field}</small></span>
        </button>)}
      </div>
      <div className={"workspace "+(tab==='demonstrations'?'demo-workspace':'')}>
        {tab !== 'demonstrations' && <SolveForm
          settings={settings} setSettings={setSettings} spec={spec} methods={catalog.methods}
          update={update} busy={busy} onSubmit={tab === 'compare' ? runComparison : (event) => event.preventDefault()} onCancel={() => abortRun.current?.abort()}
          blueprint={blueprint} showSolvers={tab === 'compare'} />}
        <div className="results">{tab === 'compare'
          ? <ComparisonResults blueprint={blueprint} precision={precision} setPrecision={setPrecision} run={run} methods={catalog.methods} equation={run ? catalog.equations[run.equation] : spec} busy={busy} />
          : <ExperimentPanel mode={tab} key={tab + settings.equation} settings={settings} spec={spec} methods={catalog.methods} onError={setError} />}</div>
      </div>
      </>}
      {spec && tab === 'history' && <section className="card">
        {history === null && !error && <p role="status">Loading saved comparisons…</p>}
        {history?.length === 0 && <p>No runs yet. <button onClick={()=>navigate('compare')}>Go to Solve</button></p>}
        {history?.length > 0 && <div className="experiment-form"><label>Equation filter<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All equations</option>{Object.entries(catalog.equations).map(([k,v])=><option key={k} value={k}>{v.name}</option>)}</select></label><button onClick={()=>setDescending(!descending)}>{descending?'Newest first':'Oldest first'}</button><label>Search runs<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Equation or run number" /></label></div>}
        {history?.length > 0 && <Table headings={['Equation', 'Date', 'Reference root', 'Methods', 'Parameters', 'Open', 'CSV','Compare','Delete']}>
          {history.filter(item=>item.id !== removed?.id && (!filter || item.equation === filter)).sort((a,b)=>descending?b.id-a.id:a.id-b.id).filter(item => (catalog.equations[item.equation].name + ' ' + item.id).toLowerCase().includes(query.toLowerCase())).map((item) => <tr key={item.id}><th scope="row">{catalog.equations[item.equation].name}</th>
            <td>{new Date(item.created_at).toLocaleString()}</td><td>{format(item.reference)}</td>
            <td>{item.settings.methods.map(m=>catalog.methods[m]).join(', ')}</td><td>{Object.entries(item.settings.parameters).map(([k,v])=>k+' = '+v).join(', ')}</td><td><button className="secondary" type="button" onClick={() => openRun(item.id)}>Open run</button></td>
            <td><a href={'/api/runs/' + item.id + '/csv'}>Download CSV</a></td><td><input aria-label={'Select run '+item.id} type="checkbox" checked={compareIds.includes(item.id)} disabled={!compareIds.includes(item.id) && compareIds.length===2} onChange={e=>{setPairResults([]);setCompareIds(e.target.checked?[...compareIds,item.id]:compareIds.filter(id=>id!==item.id))}}/></td><td><button disabled={!!removed} onClick={()=>removeRun(item)}>Delete</button></td></tr>)}
        </Table>}
        {compareIds.length===2 && <button onClick={async()=>{try{setPairResults(await Promise.all(compareIds.map(id=>api.get('/runs/'+id).then(r=>r.data))))}catch(e){setError(errorMessage(e))}}}>Compare selected runs</button>}
        {pairResults.length>0 && <Table headings={['Method',...pairResults.map(r=>'Run '+r.id+' · iterations / root')]}>{Object.entries(catalog.methods).map(([key,name])=><tr key={key}><th>{name}</th>{pairResults.map(r=>{const v=r.results.find(t=>t.method===key);return <td key={r.id}>{v?v.iterations+' / '+format(v.root):'—'}</td>})}</tr>)}</Table>}
      </section>}
    <footer className="title-block"><strong>Rootline / {labels[tab]}</strong><span>Abdul Wahab · Tahir Hameed · Umair Latif</span><span>GSL-321 · BSE-7(B)</span><span>Run {run?.id ?? '—'}</span></footer></main>
  </>
}
