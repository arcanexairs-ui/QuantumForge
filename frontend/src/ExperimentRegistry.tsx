import { useEffect,useState } from 'react'
import { Archive, Database, Eye, RefreshCw, ShieldCheck } from 'lucide-react'
import RegistryScene from './RegistryScene'
type RecordItem={id:string;name:string;kind:string;created_at:string;dataset_id:string|null;config:Record<string,any>;result:Record<string,any>}
export default function ExperimentRegistry(){
 const [items,setItems]=useState<RecordItem[]>([]),[active,setActive]=useState<RecordItem|null>(null),[error,setError]=useState('')
 async function refresh(){try{const r=await fetch('/api/experiments');const j=await r.json();setItems(j.experiments??[]);setError('')}catch{setError('Local API unavailable')}}
 useEffect(()=>{refresh()},[])
 return <div className="qf-registry-page"><div className="qf-backtest-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> RESEARCH MEMORY / RUN ARCHIVE</div><h1>Experiment <em>Registry</em></h1><p>A persistent local record of generated datasets, model evaluations and reproducible research runs.</p></div><div className="qf-backtest-badge"><Archive size={13}/> SQLITE ARCHIVE</div></div>
 <RegistryScene count={items.length}/>
 <div className="qf-registry-summary"><div><b>{items.length}</b><span>STORED EXPERIMENTS</span></div><div><b>{new Set(items.map(x=>x.dataset_id).filter(Boolean)).size}</b><span>DATASETS REFERENCED</span></div><div><b>{new Set(items.map(x=>x.kind)).size}</b><span>EXPERIMENT TYPES</span></div><button className="subtle-button" onClick={refresh}><RefreshCw size={13}/> Refresh archive</button></div>
 <section className="panel qf-registry-list"><div className="panel-header"><div><span className="panel-overline">PERSISTED RUNS</span><h3>Experiment history</h3></div><span className="control-badge"><ShieldCheck size={12}/> LOCAL ONLY</span></div>
 {items.length?items.map(item=><button className="qf-registry-row" key={item.id} onClick={()=>setActive(item)}><span className="qf-registry-icon"><Database size={16}/></span><span className="qf-registry-info"><b>{item.name}</b><small>{item.kind} · {new Date(item.created_at).toLocaleString()}</small></span><span className="qf-registry-id">{item.id.slice(0,8)}</span><Eye size={15}/></button>):<div className="qf-registry-empty"><Archive size={25}/><b>No saved experiments yet</b><span>Dataset evaluations, QAOA research and manually saved optimizer runs appear here. Use the refresh control after running another workspace.</span></div>}
 </section>
 {active&&<section className="panel qf-registry-detail"><div className="panel-header"><div><span className="panel-overline">RUN DETAIL / {active.id.slice(0,8)}</span><h3>{active.name}</h3></div><button className="subtle-button" onClick={()=>setActive(null)}>Close</button></div><pre>{JSON.stringify({configuration:active.config,result:active.result},null,2)}</pre></section>}
 {error&&<p className="qf-backtest-error">{error}</p>}<footer className="footer"><span>QUANTUMFORGE · EXPERIMENT REGISTRY</span><span>REPRODUCIBILITY FIRST · NO CLOUD STORAGE</span></footer></div>
}
