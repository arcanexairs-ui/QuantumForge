import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Float, OrbitControls, Stars, Line, Html } from '@react-three/drei'
import { Activity, ArrowRightLeft, Play, RefreshCw, ShieldCheck } from 'lucide-react'

type Dataset={id:string;name:string;symbols:string[];observations:number}
type Method = { method:string; mean_objective:number; std_objective:number; best_objective:number; mean_gap:number; mean_gap_percent:number; exact_match_rate:number; mean_runtime_ms:number; runtime_std_ms:number; trial_objectives:number[] }
type Report = { exact_reference:{selected_assets:string[]; objective_value:number}; methods:Method[]; candidate_count:number; trials?:number; limitations:string[] }

function ComparisonScene({phase}:{phase:number}) {
  const nodes=[[-2,0,0],[-.7,1.1,.1],[.7,-.8,.2],[2,.3,0]]
  return <Canvas camera={{position:[0,0,6],fov:42}} dpr={[1,1.5]}>
    <color attach="background" args={['#090d19']} /><ambientLight intensity={.7}/><pointLight position={[3,3,4]} intensity={35} color="#8e7cff"/>
    <Stars radius={35} depth={20} count={900} factor={2} fade speed={.35}/>
    {nodes.map((p,i)=><Float key={i} speed={1+i*.25} rotationIntensity={.25} floatIntensity={.4}><mesh position={p as [number,number,number]} scale={.34+(i%2)*.1}><icosahedronGeometry args={[1,2]}/><meshStandardMaterial color={i===0?'#7e70e8':i===1?'#50d9c4':i===2?'#d6a86a':'#719eea'} emissive={i===1?'#164f4a':'#27204e'} emissiveIntensity={.7} metalness={.65} roughness={.22}/></mesh></Float>)}
    {nodes.slice(0,3).map((p,i)=><Line key={i} points={[p as [number,number,number],nodes[i+1] as [number,number,number]]} color={phase%2?'#65d9c5':'#9888ff'} lineWidth={1.2} transparent opacity={.65}/>)}
    <Html position={[0,-1.85,0]} center><div style={{font:'9px monospace',letterSpacing:2,color:'#91a0bd',whiteSpace:'nowrap'}}>CLASSICAL SEARCH SPACE · {phase?'TRIALS COMPLETE':'READY'}</div></Html>
    <OrbitControls enablePan={false} minDistance={4} maxDistance={9} autoRotate autoRotateSpeed={.45}/>
  </Canvas>
}

export default function AlgorithmComparisonLab(){
 const [assets,setAssets]=useState(['AURORA','NOVA','PULSE','ORBIT'])
 const [datasets,setDatasets]=useState<Dataset[]>([])
 const [datasetId,setDatasetId]=useState(()=>localStorage.getItem('qf-active-dataset')??'')
 useEffect(()=>{fetch('/api/datasets').then(r=>r.json()).then(d=>setDatasets(d.datasets??[])).catch(()=>setDatasets([]))},[])
 useEffect(()=>{const d=datasets.find(x=>x.id===datasetId);if(d){const supported=d.symbols.slice(0,10);setAssets(supported);setCardinality(Math.min(2,supported.length-1));setReport(null)}},[datasetId,datasets])
 const [cardinality,setCardinality]=useState(2),[trials,setTrials]=useState(8),[steps,setSteps]=useState(700),[seed,setSeed]=useState(20261217)
 const [report,setReport]=useState<Report|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[phase,setPhase]=useState(0)
 const selectedDataset=datasets.find(x=>x.id===datasetId)
 const universe=selectedDataset?selectedDataset.symbols.slice(0,10):['AURORA','NOVA','PULSE','ORBIT','HELIX','VECTOR']
 async function run(){setBusy(true);setError('');try{const r=await fetch('/api/algorithms/compare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assets,cardinality,trials,steps,seed,risk_aversion:.35,dataset_id:datasetId||null})});const data=await r.json();if(!r.ok)throw new Error(data.detail??'Comparison failed');setReport(data);setPhase(v=>v+1)}catch(e){setError(e instanceof Error?e.message:'Local API unavailable')}finally{setBusy(false)}}
 return <div className="qf-lab-page">
  <div className="qf-lab-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> ALGORITHM INTELLIGENCE / 04</div><h1>Algorithm <em>Comparison Lab</em></h1><p>Run reproducible classical solver trials against an exact reference. Inspect solution quality, stability and local runtime separately.</p></div><div className="qf-lab-status"><span className="live-pulse"/> DETERMINISTIC EXPERIMENT</div></div>
  <div className="qf-compare-hero"><div className="qf-compare-copy"><span className="panel-overline">SEARCH DYNAMICS / INTERACTIVE MODEL</span><h2>Different search strategies.<br/><em>One exact reference.</em></h2><p>Simulated annealing explores uphill moves probabilistically; multi-start local search repeatedly descends through cardinality-preserving swaps.</p><div className="qf-compare-tags"><span>EXACT ENUMERATION</span><span>SIMULATED ANNEALING</span><span>LOCAL SEARCH</span></div></div><div className="qf-compare-canvas"><ComparisonScene phase={phase}/></div></div>
  <div className="qf-compare-grid">
   <section className="panel"><div className="panel-header"><div><span className="panel-overline">EXPERIMENT CONFIGURATION</span><h3>Problem & solver controls</h3></div><span className="control-badge">LOCAL CPU</span></div>
    <label className="qf-dataset-selector">ACTIVE DATASET<select value={datasetId} onChange={e=>{const id=e.target.value;setDatasetId(id);if(id)localStorage.setItem('qf-active-dataset',id);else localStorage.removeItem('qf-active-dataset')}}><option value="">Default deterministic universe</option>{datasets.map(d=><option key={d.id} value={d.id}>{d.name} · {d.observations} obs</option>)}</select><small>All compared heuristics and the exact reference use the selected saved synthetic dataset. {selectedDataset&&selectedDataset.symbols.length>10?'This solver supports up to 10 assets; the first 10 are loaded.':''}</small></label><div className="control-label">ASSET UNIVERSE <span>{assets.length} SELECTED</span></div><div className="asset-pills">{universe.map(a=><button key={a} className={assets.includes(a)?'asset-pill selected':'asset-pill'} onClick={()=>setAssets(v=>v.includes(a)?v.filter(x=>x!==a):[...v,a])}>{assets.includes(a)?'✓ ':''}{a}</button>)}</div>
    <div className="slider-control"><div><label>Portfolio cardinality</label><b>{cardinality}</b></div><input type="range" min="1" max={Math.max(1,assets.length-1)} value={Math.min(cardinality,Math.max(1,assets.length-1))} onChange={e=>setCardinality(+e.target.value)} disabled={assets.length<2}/></div>
    <div className="slider-control"><div><label>Independent trials</label><b>{trials}</b></div><input type="range" min="2" max="30" step="1" value={trials} onChange={e=>setTrials(+e.target.value)}/></div>
    <div className="slider-control"><div><label>Annealing steps / trial</label><b>{steps.toLocaleString()}</b></div><input type="range" min="100" max="5000" step="100" value={steps} onChange={e=>setSteps(+e.target.value)}/></div>
    <div className="slider-control"><div><label>Reproducibility seed</label><b>{seed}</b></div><input type="range" min="1" max="99999" value={seed%99999||1} onChange={e=>setSeed(+e.target.value)}/></div>
    <button className="execute-button" onClick={run} disabled={busy||assets.length<2||cardinality>=assets.length}><span>{busy?<RefreshCw size={15} className="spin"/>:<Play size={15} fill="currentColor"/>}</span>{busy?'Running repeated trials…':'Run algorithm comparison'}</button>
    {error&&<p className="qf-error">{error}</p>}
   </section>
   <section className="panel qf-reference-panel"><span className="panel-overline">REFERENCE SOLVER</span><h3>Exact feasible enumeration</h3><div className="qf-reference-number">{report?report.candidate_count:'—'}</div><p>Combinations checked at the selected cardinality. This defines the optimum for this bounded synthetic instance.</p>{report&&<div className="qf-exact-answer"><ShieldCheck size={16}/><div><b>{report.exact_reference.selected_assets.join(' · ')}</b><small>Exact reference objective {report.exact_reference.objective_value.toFixed(5)}</small></div></div>}<div className="qf-reference-foot"><Activity size={14}/> Quality · Stability · Runtime</div></section>
  </div>
  {report&&<section className="panel qf-results"><div className="panel-header"><div><span className="panel-overline">REPEATED TRIAL RESULTS</span><h3>Solver scorecard</h3></div><span className="control-badge">{trials} TRIALS / METHOD</span></div><div className="qf-method-grid">{report.methods.map(m=><article className="qf-method-card" key={m.method}><span>{m.method.replaceAll('_',' ').toUpperCase()}</span><strong>{m.mean_gap_percent.toFixed(3)}%</strong><small>Mean objective gap vs exact</small><div className="qf-method-stats"><div><b>{(m.exact_match_rate*100).toFixed(1)}%</b><small>Exact-match rate</small></div><div><b>{m.mean_runtime_ms.toFixed(2)} ms</b><small>Mean runtime</small></div><div><b>{m.std_objective.toFixed(5)}</b><small>Objective σ</small></div><div><b>{m.best_objective.toFixed(5)}</b><small>Best objective</small></div></div><div className="qf-trial-bars">{m.trial_objectives.map((v,i)=><i key={i} title={'Trial '+(i+1)+': '+v.toFixed(5)} style={{height:(12+Math.min(88,Math.abs(v-m.best_objective)*800))+'%'}}/>)}</div></article>)}</div><div className="qf-limitations"><b>Interpretation guardrails</b>{report.limitations.map(x=><p key={x}>• {x}</p>)}</div></section>}
  <div className="qf-compare-note"><ArrowRightLeft size={14}/> This is a classical algorithm study. The QAOA Research Lab remains a separate quantum-circuit simulator; this page does not imply a quantum speedup.</div>
 </div>
}
