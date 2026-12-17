import { useEffect, useState } from 'react'
import AmbientResearchScene from './AmbientResearchScene'
import { Activity, Atom, BarChart3, Clock3, Gauge, Play, RefreshCw, ShieldCheck, Target } from 'lucide-react'

type Dataset={id:string;name:string;symbols:string[];observations:number}
type Trial = {
  run: number; seed: number; elapsed_seconds: number; selected_assets: string[]
  bitstring: string; sample_objective: number | null; absolute_objective_gap: number | null
  relative_objective_gap: number | null; feasible_probability: number; feasible_shots: number
  matches_exact: boolean
}
type Benchmark = {
  configuration: { assets: string[]; cardinality: number; repetitions: number; shots_per_run: number; grid_points_per_angle: number; parameter_evaluations_per_run: number }
  classical: { elapsed_seconds: number; selected_assets: string[]; bitstring: string; objective_value: number; evaluated_candidates: number }
  qaoa: { runs: number; mean_elapsed_seconds: number; median_elapsed_seconds: number; mean_feasible_probability: number; exact_match_rate: number; mean_absolute_objective_gap: number | null; best_absolute_objective_gap: number | null; mean_relative_objective_gap: number | null; total_parameter_evaluations: number }
  trials: Trial[]; interpretation: string
}
const fmt = (v:number) => v.toFixed(4)
const ms = (v:number) => v < 1 ? `${(v*1000).toFixed(1)} ms` : `${v.toFixed(3)} s`

export default function BenchmarkLab() {
  const [assets,setAssets] = useState(['AURORA','NOVA','PULSE'])
  const [datasets,setDatasets] = useState<Dataset[]>([])
  const [datasetId,setDatasetId] = useState(()=>localStorage.getItem('qf-active-dataset')??'')
  const [cardinality,setCardinality] = useState(2)
  const [risk,setRisk] = useState(0.35)
  const [runs,setRuns] = useState(3)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [result,setResult] = useState<Benchmark|null>(null)
  const selectedDataset=datasets.find(d=>d.id===datasetId)
  const universe=selectedDataset?selectedDataset.symbols.slice(0,8):['AURORA','NOVA','PULSE','ORBIT','HELIX','VECTOR']
  useEffect(()=>{fetch('/api/datasets').then(r=>r.json()).then(d=>setDatasets(d.datasets??[])).catch(()=>setDatasets([]))},[])
  useEffect(()=>{const d=datasets.find(x=>x.id===datasetId);if(d){const supported=d.symbols.slice(0,8);setAssets(supported);setCardinality(Math.min(2,supported.length));setResult(null)}},[datasetId,datasets])
  async function execute() {
    setBusy(true); setError('')
    try {
      const response = await fetch('/api/benchmark',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assets,cardinality,risk_aversion:risk,repetitions:runs,shots:512,grid_points:10,seed:2026,dataset_id:datasetId||null})})
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.detail ?? 'Benchmark request failed')
      setResult(payload)
    } catch(e) { setError(e instanceof Error ? e.message : 'Local API unavailable') }
    finally { setBusy(false) }
  }
  return <div className="qf-benchmark-page">
    <AmbientResearchScene label="CLASSICAL × QUANTUM BENCHMARK SPACE" />
    <div className="qf-benchmark-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> PERFORMANCE RESEARCH / REPEATED EXPERIMENTS</div><h1>Classical <em>vs</em> quantum</h1><p>Measure solution quality, feasibility, repeatability and runtime against an exact small-instance reference. No assumed quantum advantage.</p></div><div className="qf-benchmark-badge"><Activity size={13}/> LOCAL BENCHMARK ENGINE</div></div>
    <div className="qf-benchmark-banner"><div className="qf-benchmark-orb"><BarChart3 size={21}/></div><div><b>Evidence before advantage.</b><span>Exact enumeration checks every feasible subset. QAOA runs a noiseless NumPy p=1 statevector with seeded measurement sampling.</span></div><i>EXPERIMENT 002</i></div>
    <section className="qf-benchmark-config panel">
      <div className="panel-header"><div><span className="panel-overline">CONTROL DECK</span><h3>Benchmark configuration</h3></div><span className="control-badge"><ShieldCheck size={12}/> REPRODUCIBLE</span></div><label className="qf-dataset-selector">ACTIVE DATASET<select value={datasetId} onChange={e=>{const id=e.target.value;setDatasetId(id);if(id)localStorage.setItem('qf-active-dataset',id);else localStorage.removeItem('qf-active-dataset')}}><option value="">Default deterministic universe</option>{datasets.map(d=><option key={d.id} value={d.id}>{d.name} · {d.observations} obs</option>)}</select><small>Repeated classical and QAOA trials use the selected saved return matrix. {selectedDataset&&selectedDataset.symbols.length>8?'QAOA supports up to 8 assets; the first 8 are loaded.':''}</small></label>
      <div className="qf-benchmark-controls"><div className="qf-benchmark-assets"><label>ASSET REGISTER <span>{assets.length} SELECTED</span></label><div>{universe.map(a=><button key={a} className={assets.includes(a)?'selected':''} onClick={()=>setAssets(cur=>cur.includes(a)?cur.filter(x=>x!==a):[...cur,a])}>{a}</button>)}</div></div>
        <div className="qf-benchmark-slider"><label>TARGET CARDINALITY <b>{cardinality}</b></label><input type="range" min="1" max={Math.max(1,assets.length)} value={Math.min(cardinality,Math.max(1,assets.length))} onChange={e=>setCardinality(Number(e.target.value))} disabled={!assets.length}/></div>
        <div className="qf-benchmark-slider"><label>RISK AVERSION <b>{risk.toFixed(2)}</b></label><input type="range" min="0" max="2" step=".05" value={risk} onChange={e=>setRisk(Number(e.target.value))}/></div>
        <div className="qf-benchmark-slider"><label>REPEATED RUNS <b>{runs}</b></label><input type="range" min="2" max="8" value={runs} onChange={e=>setRuns(Number(e.target.value))}/></div>
      </div>
      <button className="qf-benchmark-run" onClick={execute} disabled={busy||assets.length<2||cardinality>assets.length}><span>{busy?<RefreshCw className="spin" size={15}/>:<Play size={15}/>}</span>{busy?'Executing repeated benchmark…':'Execute benchmark'}<Atom size={16}/></button>
      {error&&<div className="qf-benchmark-error">{error}. Start the local FastAPI service and retry.</div>}
    </section>
    {result ? <>
      <div className="qf-benchmark-results-head"><div><span className="panel-overline">MEASURED OUTPUT</span><h2>Experiment results</h2></div><span>{result.configuration.repetitions} REPEATS · {result.configuration.shots_per_run.toLocaleString()} SHOTS / RUN</span></div>
      <div className="qf-benchmark-metrics">
        <div className="metric-card"><div className="metric-top"><span className="metric-icon"><Target size={16}/></span><span className="metric-trend">QUALITY</span></div><div className="metric-label">Exact match rate</div><div className="metric-value">{(result.qaoa.exact_match_rate*100).toFixed(1)}%</div><div className="metric-change">Across independent seeds</div></div>
        <div className="metric-card"><div className="metric-top"><span className="metric-icon"><Gauge size={16}/></span><span className="metric-trend">FEASIBILITY</span></div><div className="metric-label">Mean feasible probability</div><div className="metric-value">{(result.qaoa.mean_feasible_probability*100).toFixed(1)}%</div><div className="metric-change">Probability mass on valid cardinality</div></div>
        <div className="metric-card"><div className="metric-top"><span className="metric-icon"><Clock3 size={16}/></span><span className="metric-trend">RUNTIME</span></div><div className="metric-label">Median QAOA runtime</div><div className="metric-value">{ms(result.qaoa.median_elapsed_seconds)}</div><div className="metric-change">Python + NumPy · local machine</div></div>
        <div className="metric-card"><div className="metric-top"><span className="metric-icon"><BarChart3 size={16}/></span><span className="metric-trend">OBJECTIVE GAP</span></div><div className="metric-label">Mean absolute gap</div><div className="metric-value">{result.qaoa.mean_absolute_objective_gap===null?'—':fmt(result.qaoa.mean_absolute_objective_gap)}</div><div className="metric-change">QAOA sampled solution vs exact</div></div>
      </div>
      <div className="qf-benchmark-comparison">
        <section className="panel"><div className="panel-header"><div><span className="panel-overline">REFERENCE SOLUTION</span><h3>Exact classical enumeration</h3></div><span className="qf-benchmark-method">GROUND TRUTH</span></div><div className="qf-benchmark-winner">{result.classical.selected_assets.map(a=><b key={a}>{a}</b>)}</div><div className="qf-benchmark-kv"><span>Bitstring <b>{result.classical.bitstring}</b></span><span>Objective <b>{fmt(result.classical.objective_value)}</b></span><span>Feasible candidates <b>{result.classical.evaluated_candidates}</b></span><span>Runtime <b>{ms(result.classical.elapsed_seconds)}</b></span></div></section>
        <section className="panel"><div className="panel-header"><div><span className="panel-overline">VARIATIONAL APPROXIMATION</span><h3>QAOA statevector</h3></div><span className="qf-benchmark-method qaoa">DEPTH P = 1</span></div><div className="qf-benchmark-qaoa-readout"><b>{(result.qaoa.exact_match_rate*100).toFixed(0)}<small>%</small></b><span>EXACT MATCH FREQUENCY</span></div><div className="qf-benchmark-kv"><span>Mean runtime <b>{ms(result.qaoa.mean_elapsed_seconds)}</b></span><span>Best objective gap <b>{result.qaoa.best_absolute_objective_gap===null?'—':fmt(result.qaoa.best_absolute_objective_gap)}</b></span><span>Parameter evaluations <b>{result.qaoa.total_parameter_evaluations}</b></span><span>Mean feasible mass <b>{(result.qaoa.mean_feasible_probability*100).toFixed(2)}%</b></span></div></section>
      </div>
      <section className="panel qf-trial-panel"><div className="panel-header"><div><span className="panel-overline">RUN-BY-RUN TELEMETRY</span><h3>Repeated trial distribution</h3></div><span className="muted-label">SEEDED INDEPENDENT SAMPLING</span></div><div className="qf-trial-table"><div className="qf-trial-head"><span>RUN / SEED</span><span>SELECTED SAMPLE</span><span>OBJECTIVE GAP</span><span>FEASIBLE MASS</span><span>RUNTIME</span><span>EXACT</span></div>{result.trials.map(t=><div className="qf-trial-row" key={t.run}><b>#{String(t.run).padStart(2,'0')} <small>{t.seed}</small></b><span>{t.selected_assets.join(' / ')||'No feasible sample'}</span><span>{t.absolute_objective_gap===null?'—':fmt(t.absolute_objective_gap)}</span><span><i><em style={{width:`${t.feasible_probability*100}%`}}/></i>{(t.feasible_probability*100).toFixed(1)}%</span><span>{ms(t.elapsed_seconds)}</span><strong className={t.matches_exact?'yes':'no'}>{t.matches_exact?'MATCH':'GAP'}</strong></div>)}</div></section>
      <div className="qf-benchmark-caveat"><Atom size={15}/><p>{result.interpretation}</p></div>
    </>:<div className="qf-benchmark-empty"><div><div className="qf-benchmark-empty-orb"><BarChart3 size={25}/></div><b>Awaiting first benchmark run</b><span>Configure the experiment and execute it to populate measured comparison data. The page intentionally contains no fabricated performance figures.</span></div></div>}
    <footer className="footer"><span>QUANTUMFORGE <i>·</i> BENCHMARK WORKBENCH</span><span>SIMULATED DATA <i>·</i> LOCAL COMPUTE <i>·</i> NO QUANTUM ADVANTAGE CLAIM</span></footer>
  </div>
}
