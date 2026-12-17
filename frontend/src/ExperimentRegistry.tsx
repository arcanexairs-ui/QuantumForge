import { useEffect,useMemo,useState } from 'react'
import { Archive, Database, Download, Eye, RefreshCw, Search, ShieldCheck } from 'lucide-react'
import RegistryScene from './RegistryScene'

type RecordItem={id:string;name:string;kind:string;created_at:string;dataset_id:string|null;config:Record<string,any>;result:Record<string,any>}

export default function ExperimentRegistry(){
 const [items,setItems]=useState<RecordItem[]>([])
 const [active,setActive]=useState<RecordItem|null>(null)
 const [error,setError]=useState('')
 const [query,setQuery]=useState('')
 const [kind,setKind]=useState('all')
 const [loading,setLoading]=useState(false)
 function exportJson(value:unknown,filename:string){
  const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'})
  const url=URL.createObjectURL(blob)
  const anchor=document.createElement('a')
  anchor.href=url
  anchor.download=filename
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 async function refresh(){
  setLoading(true)
  try{
   const r=await fetch('/api/experiments')
   if(!r.ok) throw new Error('Registry request failed')
   const j=await r.json()
   setItems(j.experiments??[])
   setError('')
  }catch{setError('Local API unavailable. Start the QuantumForge backend and refresh the archive.')}
  finally{setLoading(false)}
 }
 useEffect(()=>{refresh()},[])
 const kinds=useMemo(()=>Array.from(new Set(items.map(item=>item.kind))).sort(),[items])
 const filtered=useMemo(()=>{
  const needle=query.trim().toLowerCase()
  return items.filter(item=>{
   const matchesKind=kind==='all'||item.kind===kind
   const haystack=[item.name,item.kind,item.id,item.dataset_id??''].join(' ').toLowerCase()
   return matchesKind&&(!needle||haystack.includes(needle))
  })
 },[items,kind,query])
 return <div className="qf-registry-page">
  <div className="qf-backtest-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> RESEARCH MEMORY / RUN ARCHIVE</div><h1>Experiment <em>Registry</em></h1><p>A persistent local record of generated datasets, solver evaluations and reproducible research runs.</p></div><div className="qf-backtest-badge"><Archive size={13}/> SQLITE ARCHIVE</div></div>
  <RegistryScene count={items.length}/>
  <div className="qf-registry-summary"><div><b>{items.length}</b><span>STORED EXPERIMENTS</span></div><div><b>{new Set(items.map(x=>x.dataset_id).filter(Boolean)).size}</b><span>DATASETS REFERENCED</span></div><div><b>{kinds.length}</b><span>EXPERIMENT TYPES</span></div><div className="qf-registry-actions"><button className="subtle-button" onClick={()=>exportJson(items,'quantumforge-experiment-archive.json')} disabled={!items.length}><Download size={13}/> Export archive</button><button className="subtle-button" onClick={refresh} disabled={loading}><RefreshCw size={13} className={loading?'spin':''}/> {loading?'Refreshing…':'Refresh archive'}</button></div></div>
  <section className="panel qf-registry-list">
   <div className="panel-header"><div><span className="panel-overline">PERSISTED RUNS</span><h3>Experiment history <small className="qf-registry-count">{filtered.length} / {items.length}</small></h3></div><span className="control-badge"><ShieldCheck size={12}/> LOCAL ONLY</span></div>
   <div className="qf-registry-filters"><label><Search size={14}/><input aria-label="Search experiments" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, type or dataset ID…"/></label><select aria-label="Filter experiment type" value={kind} onChange={e=>setKind(e.target.value)}><option value="all">All experiment types</option>{kinds.map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}</select></div>
   {filtered.length?filtered.map(item=><button className="qf-registry-row" key={item.id} onClick={()=>setActive(item)}><span className="qf-registry-icon"><Database size={16}/></span><span className="qf-registry-info"><b>{item.name}</b><small>{item.kind.replaceAll('_',' ')} · {new Date(item.created_at).toLocaleString()}{item.dataset_id?' · DATASET LINKED':' · DEFAULT SYNTHETIC DATA'}</small></span><span className="qf-registry-id">{item.id.slice(0,8)}</span><Eye size={15}/></button>):<div className="qf-registry-empty"><Archive size={25}/><b>{items.length?'No matching experiments':'No saved experiments yet'}</b><span>{items.length?'Try another search term or experiment type.':'Dataset evaluations, QAOA research, benchmarks, backtests, algorithm comparisons, stress tests and manually saved optimizer runs are archived here automatically.'}</span></div>}
  </section>
  {active&&<section className="panel qf-registry-detail"><div className="panel-header"><div><span className="panel-overline">RUN DETAIL / {active.id.slice(0,8)}</span><h3>{active.name}</h3></div><div className="qf-registry-actions"><button className="subtle-button" onClick={()=>exportJson(active,`quantumforge-${active.kind}-${active.id.slice(0,8)}.json`)}><Download size={13}/> Export run</button><button className="subtle-button" onClick={()=>setActive(null)}>Close</button></div></div><div className="qf-registry-detail-meta"><span>TYPE · {active.kind}</span><span>CREATED · {new Date(active.created_at).toLocaleString()}</span><span>DATASET · {active.dataset_id??'DEFAULT SYNTHETIC'}</span></div><pre>{JSON.stringify({configuration:active.config,result:active.result},null,2)}</pre></section>}
  {error&&<p className="qf-backtest-error">{error}</p>}<footer className="footer"><span>QUANTUMFORGE · EXPERIMENT REGISTRY</span><span>REPRODUCIBILITY FIRST · LOCAL SQLITE STORAGE</span></footer>
 </div>
}
