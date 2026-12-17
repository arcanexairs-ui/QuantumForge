import { useEffect,useState } from 'react'
import { Atom, Database, Dices, Play, RefreshCw, ShieldCheck } from 'lucide-react'
import DataFoundryScene from './DataFoundryScene'
type Dataset={id:string;name:string;created_at:string;symbols:string[];observations:number;config:Record<string,any>}
type Eval={dataset_id:string;selected_assets:string[];bitstring:string;objective_value:number;expected_return:number;volatility:number;evaluated_candidates:number;method:string;explanation:string}
export default function DataFoundry(){
 const [name,setName]=useState('Scenario dataset')
 const [symbols,setSymbols]=useState('AURORA,NOVA,PULSE,ORBIT,HELIX,VECTOR')
 const [periods,setPeriods]=useState(252),[seed,setSeed]=useState(20261217)
 const [distribution,setDistribution]=useState('normal'),[mean,setMean]=useState(.0005),[vol,setVol]=useState(.012),[corr,setCorr]=useState(.3),[regime,setRegime]=useState(false)
 const [datasets,setDatasets]=useState<Dataset[]>([]),[selected,setSelected]=useState(''),[activeDataset,setActiveDataset]=useState(()=>localStorage.getItem('qf-active-dataset')??''),[cardinality,setCardinality]=useState(3)
 const [busy,setBusy]=useState(false),[evaluating,setEvaluating]=useState(false),[error,setError]=useState(''),[evaluation,setEvaluation]=useState<Eval|null>(null)
 async function refresh(){const r=await fetch('/api/datasets');const j=await r.json();if(!r.ok)throw Error(j.detail??'Unable to load saved datasets');setDatasets(j.datasets??[])}
 useEffect(()=>{refresh().catch(()=>setError('Local API unavailable'))},[])
 function randomizeSeed(){const value=new Uint32Array(1);crypto.getRandomValues(value);setSeed(value[0])}
 async function generate(){
  setBusy(true);setError('');setEvaluation(null)
  try{const r=await fetch('/api/datasets/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,assets:symbols.split(',').map(s=>s.trim().toUpperCase()).filter(Boolean),periods,seed,distribution,mean_daily:mean,volatility:vol,correlation:corr,regime_shift:regime})});const j=await r.json();if(!r.ok)throw Error(j.detail??'Generation failed');setSelected(j.id);setCardinality(Math.min(3,j.symbols.length));await refresh()}catch(e){setError(e instanceof Error?e.message:'Generation failed')}finally{setBusy(false)}
 }
 async function evaluate(){
  setEvaluating(true);setError('')
  try{const r=await fetch('/api/datasets/evaluate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataset_id:selected,cardinality})});const j=await r.json();if(!r.ok)throw Error(j.detail??'Evaluation failed');setEvaluation(j);const saved=await fetch('/api/experiments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Dataset stress test · '+(datasets.find(d=>d.id===selected)?.name??'Generated'),kind:'dataset_evaluation',dataset_id:selected,config:{cardinality},result:j})});if(!saved.ok){const payload=await saved.json().catch(()=>({}));throw Error(payload.detail??'Evaluation completed, but its experiment record could not be saved. Retry saving from the registry.')}}catch(e){setError(e instanceof Error?e.message:'Evaluation failed')}finally{setEvaluating(false)}
 }
 const current=datasets.find(d=>d.id===selected)
 return <div className="qf-foundry-page">
  <div className="qf-backtest-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> SYNTHETIC DATA ENGINE / SCENARIO LAB</div><h1>Data <em>Foundry</em></h1><p>Generate fresh, reproducible datasets from configurable stochastic assumptions, then run the exact portfolio model against each new scenario.</p></div><div className="qf-backtest-badge"><Dices size={13}/> STOCHASTIC LAB</div></div>
  <div className="qf-foundry-hero"><DataFoundryScene seed={seed}/><div className="qf-foundry-hero-copy"><span>DATA GENERATION CORE / 001</span><h2>Don't just test the model once.<br/><em>Stress it across many worlds.</em></h2><p>Change random seed, return distribution, volatility, cross-asset correlation and regime behaviour. Every generated dataset is stored locally in SQLite and can be replayed later.</p><div><i/> SEEDED · REPRODUCIBLE · LOCAL</div></div></div>
  <section className="panel qf-foundry-config"><div className="panel-header"><div><span className="panel-overline">SCENARIO PARAMETERS</span><h3>Construct a new data universe</h3></div><span className="control-badge"><ShieldCheck size={12}/> NO EXTERNAL DATA</span></div>
   <div className="qf-foundry-grid">
    <label className="qf-foundry-field wide">DATASET NAME<input value={name} onChange={e=>setName(e.target.value)}/></label>
    <label className="qf-foundry-field wide">ASSET SYMBOLS · COMMA SEPARATED<input value={symbols} onChange={e=>setSymbols(e.target.value)}/><small>2–12 unique synthetic assets. These symbols are scenario labels, not securities.</small></label>
    <label className="qf-foundry-field">RETURN DISTRIBUTION<select value={distribution} onChange={e=>setDistribution(e.target.value)}><option value="normal">Gaussian / Normal</option><option value="student_t">Student-t / Heavy tails</option><option value="fat_tail">Extreme fat-tail stress</option></select></label>
    <div className="qf-foundry-field"><span>RANDOM SEED</span><div className="qf-foundry-seed-row"><input type="number" min="0" max="4294967295" value={seed} onChange={e=>setSeed(Number(e.target.value))}/><button type="button" onClick={randomizeSeed} title="Generate a new random seed">Randomize</button></div><small>Same seed and settings reproduce the same scenario.</small></div>
    <label className="qf-foundry-field">OBSERVATIONS · {periods}<input type="range" min="60" max="2000" step="20" value={periods} onChange={e=>setPeriods(Number(e.target.value))}/></label>
    <label className="qf-foundry-field">DAILY MEAN · {(mean*100).toFixed(3)}%<input type="range" min="-0.005" max="0.005" step="0.0001" value={mean} onChange={e=>setMean(Number(e.target.value))}/></label>
    <label className="qf-foundry-field">DAILY VOLATILITY · {(vol*100).toFixed(2)}%<input type="range" min="0.001" max=".08" step=".001" value={vol} onChange={e=>setVol(Number(e.target.value))}/></label>
    <label className="qf-foundry-field">CROSS-ASSET CORRELATION · {corr.toFixed(2)}<input type="range" min="-.5" max=".9" step=".05" value={corr} onChange={e=>setCorr(Number(e.target.value))}/></label>
    <label className="qf-foundry-toggle"><input type="checkbox" checked={regime} onChange={e=>setRegime(e.target.checked)}/> Add second-half volatility regime shift <small>Introduces a deterministic structural stress regime after midpoint.</small></label>
   </div>
   <button className="qf-backtest-run" onClick={generate} disabled={busy}><span>{busy?<RefreshCw className="spin" size={15}/>:<Dices size={15}/>}</span>{busy?'Generating and persisting dataset…':'Generate fresh dataset'}<Database size={16}/></button>
  </section>
  <div className="qf-foundry-lower">
   <section className="panel"><div className="panel-header"><div><span className="panel-overline">DATASET VAULT</span><h3>Generated universes</h3></div><button className="subtle-button" onClick={()=>refresh().catch(e=>setError(e instanceof Error?e.message:"Unable to refresh datasets"))}><RefreshCw size={13}/></button></div>
    <div className="qf-dataset-list">{datasets.map(d=><button key={d.id} className={selected===d.id?'active':''} onClick={()=>{setSelected(d.id);setCardinality(Math.min(3,d.symbols.length));setEvaluation(null)}}><span><b>{d.name}</b><small>{d.symbols.length} assets · {d.observations} observations · seed {d.config.seed}</small></span><i>{new Date(d.created_at).toLocaleDateString()}</i></button>)}{!datasets.length&&<p className="muted-label">No datasets generated yet.</p>}</div>
   </section>
   <section className="panel"><div className="panel-header"><div><span className="panel-overline">MODEL GENERALIZATION CHECK</span><h3>Test on selected dataset</h3></div><Atom size={17}/></div>
    {current?<><div className="qf-foundry-selected"><b>{current.name}</b><span>{current.symbols.join(' / ')}</span><small>{current.config.distribution} · μ {current.config.mean_daily} · σ {current.config.volatility} · ρ {current.config.correlation}</small></div><label className="qf-foundry-field">PORTFOLIO CARDINALITY · {cardinality}<input type="range" min="1" max={current.symbols.length} value={cardinality} onChange={e=>setCardinality(Number(e.target.value))}/></label><button className="qf-backtest-run" onClick={()=>{localStorage.setItem('qf-active-dataset',selected);setActiveDataset(selected)}} disabled={!selected}><Database size={14}/>{activeDataset===selected?'Active research dataset':'Set as active research dataset'}</button><button className="qf-backtest-run" onClick={evaluate} disabled={evaluating}>{evaluating?<RefreshCw className="spin" size={15}/>:<Play size={15}/>}Run exact optimizer on this dataset</button></>:<p className="muted-label">Generate or select a dataset to enable evaluation.</p>}
    {evaluation&&<div className="qf-foundry-result"><span>EXACT CLASSICAL BASELINE</span><h3>{evaluation.selected_assets.join(' / ')}</h3><div>Expected return <b>{(evaluation.expected_return*100).toFixed(2)}%</b></div><div>Annualized volatility <b>{(evaluation.volatility*100).toFixed(2)}%</b></div><div>Candidate portfolios <b>{evaluation.evaluated_candidates}</b></div><small>{evaluation.explanation}</small></div>}
   </section>
  </div>
  {error&&<div className="qf-backtest-error">{error}</div>}
  <footer className="footer"><span>QUANTUMFORGE · DATA FOUNDRY</span><span>GENERATED SYNTHETIC DATA · SQLITE PERSISTENCE · MODEL STRESS TESTS</span></footer>
 </div>
}
