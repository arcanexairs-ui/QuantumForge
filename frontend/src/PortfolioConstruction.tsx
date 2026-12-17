import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Float, OrbitControls, Stars, Line, Html } from '@react-three/drei'
import { ArrowUpRight, Check, CircleHelp, Play, RefreshCw, Scale, Target } from 'lucide-react'

type Asset={symbol:string;expected_return:number;volatility:number}
type Dataset={id:string;name:string;symbols:string[];observations:number}
type Result={selected_assets:string[];bitstring:string;objective_value:number;expected_return:number;volatility:number;cardinality:number;evaluated_candidates:number;weights:Record<string,number>;explanation:string}
type Qubo={variables:string[];linear:Record<string,number>;quadratic:Record<string,number>;penalty_strength:number;constraint:string;convention:string}

function PortfolioScene({assets,selected,weights}:{assets:Asset[];selected:string[];weights:Record<string,number>}){
 const active=assets.filter(a=>selected.includes(a.symbol))
 const points=active.map((a,i)=>{const angle=i/Math.max(active.length,1)*Math.PI*2;const w=weights[a.symbol]??1/Math.max(active.length,1);return [Math.cos(angle)*1.35,Math.sin(angle)*1.05,(w-.25)*1.2] as [number,number,number]})
 return <Canvas camera={{position:[0,0,5.5],fov:43}} dpr={[1,1.5]}><color attach="background" args={['#090e1a']}/><ambientLight intensity={.75}/><pointLight position={[2,3,4]} intensity={24} color="#887aff"/><pointLight position={[-3,-2,2]} intensity={9} color="#4bd6c1"/><Stars radius={30} depth={18} count={700} factor={1.8} fade speed={.25}/>
 <mesh rotation={[.3,.2,0]}><torusGeometry args={[1.65,.008,8,120]}/><meshBasicMaterial color="#514c86" transparent opacity={.7}/></mesh>
 <mesh rotation={[1.3,.2,0]}><torusGeometry args={[1.25,.006,8,100]}/><meshBasicMaterial color="#3c7775" transparent opacity={.6}/></mesh>
 {points.map((p,i)=><Float key={active[i].symbol} speed={1+i*.12} floatIntensity={.25} rotationIntensity={.18}><mesh position={p} scale={.16+(weights[active[i].symbol]??1/active.length)*.35}><icosahedronGeometry args={[1,2]}/><meshStandardMaterial color={['#a99aff','#5bd9c3','#e9b66e','#76a9ff'][i%4]} emissive={['#4c3c9d','#145c51','#6a4920','#244c86'][i%4]} emissiveIntensity={.8} metalness={.65} roughness={.2}/></mesh><Html position={[p[0],p[1]-.27,p[2]]} center distanceFactor={8}><span style={{font:'8px monospace',color:'#cbd4eb',whiteSpace:'nowrap'}}>{active[i].symbol}</span></Html></Float>)}
 {points.map((p,i)=>points.length>1?<Line key={'edge'+i} points={[p,points[(i+1)%points.length]]} color="#8178c6" transparent opacity={.45} lineWidth={1}/>:null)}
 <Html position={[0,0,0]} center><div style={{font:'8px monospace',letterSpacing:2,color:'#7c8ba9',background:'#0a1020aa',padding:6,border:'1px solid #39375f',borderRadius:20}}>ALLOCATION FIELD</div></Html>
 <OrbitControls enablePan={false} minDistance={3.8} maxDistance={8} autoRotate autoRotateSpeed={.28}/>
 </Canvas>
}

export default function PortfolioConstruction(){
 const [assets,setAssets]=useState<Asset[]>([])
 const [datasets,setDatasets]=useState<Dataset[]>([])
 const [datasetId,setDatasetId]=useState(()=>localStorage.getItem('qf-active-dataset')??'')
 const [selected,setSelected]=useState<string[]>(['AURORA','NOVA','PULSE'])
 const [cardinality,setCardinality]=useState(2),[risk,setRisk]=useState(.35),[result,setResult]=useState<Result|null>(null),[qubo,setQubo]=useState<Qubo|null>(null)
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[mode,setMode]=useState<'equal'|'optimized'>('equal')
 const activeDataset=datasets.find(d=>d.id===datasetId)
 const universeSymbols=activeDataset?.symbols??assets.map(a=>a.symbol)
 useEffect(()=>{Promise.all([fetch('/api/assets').then(r=>r.json()),fetch('/api/datasets').then(r=>r.json())]).then(([a,d])=>{setAssets(a.assets??[]);setDatasets(d.datasets??[])}).catch(e=>setError(e.message))},[])
 useEffect(()=>{const d=datasets.find(x=>x.id===datasetId);if(d){setSelected(d.symbols);setCardinality(Math.min(2,d.symbols.length));setResult(null);setQubo(null);setMode('equal')}},[datasetId,datasets])
 const weights=useMemo(()=>{if(mode==='optimized'&&result?.weights)return result.weights;const w=selected.length?1/selected.length:0;return Object.fromEntries(selected.map(s=>[s,w]))},[mode,result,selected])
 async function execute(){
  setBusy(true);setError('')
  try{
   const payload={assets:selected,cardinality,risk_aversion:risk,dataset_id:datasetId||null}
   const [opt,q]=await Promise.all([
    fetch('/api/optimize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}),
    fetch('/api/qubo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
   ])
   const od=await opt.json(),qd=await q.json()
   if(!opt.ok)throw Error(od.detail??'Optimization failed')
   if(!q.ok)throw Error(qd.detail??'QUBO formulation failed')
   setResult(od);setQubo(qd);setMode('optimized')
  }catch(e){setError(e instanceof Error?e.message:'Unable to reach local optimization engine')}
  finally{setBusy(false)}
 }
 return <div className="qf-lab-page">
  <div className="qf-lab-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> PORTFOLIO ENGINEERING / 02</div><h1>Portfolio <em>Construction</em></h1><p>Define a constrained asset universe, inspect its risk-return profile, formulate the QUBO and solve the exact small-instance baseline.</p></div><div className="qf-lab-status"><span className="live-pulse"/> LOCAL OPTIMIZATION ENGINE</div></div>
  <div className="qf-portfolio-hero"><div className="qf-portfolio-copy"><span className="panel-overline">ALLOCATION TOPOLOGY / LIVE MODEL</span><h2>Shape the feasible<br/><em>portfolio space.</em></h2><p>Each selected asset becomes a node in the allocation field. The node scale represents its portfolio weight; the connected structure reflects the current selected universe.</p><div className="qf-portfolio-legend"><span><i/> SELECTED ASSET</span><span><i/> ALLOCATION WEIGHT</span><span><i/> CONSTRAINT FIELD</span></div></div><div className="qf-portfolio-canvas"><PortfolioScene assets={assets} selected={selected} weights={weights}/></div></div>
  <div className="qf-portfolio-layout">
   <section className="panel"><div className="panel-header"><div><span className="panel-overline">01 / UNIVERSE DESIGN</span><h3>Choose assets</h3></div><span className="control-badge">{selected.length} ACTIVE</span></div><label className="qf-dataset-selector">ACTIVE DATASET<select value={datasetId} onChange={e=>{const id=e.target.value;setDatasetId(id);if(id)localStorage.setItem('qf-active-dataset',id);else localStorage.removeItem('qf-active-dataset')}}><option value="">Default deterministic universe</option>{datasets.map(d=><option key={d.id} value={d.id}>{d.name} · {d.observations} obs</option>)}</select><small>Solver statistics will be derived from the selected saved synthetic dataset.</small></label><p className="panel-description">Choose at least two unique synthetic asset symbols. Returns and covariance are generated deterministically by the local model.</p>
    <div className="qf-portfolio-assets">{universeSymbols.map((symbol,i)=>{const a=assets.find(x=>x.symbol===symbol);return <button key={symbol} className={selected.includes(symbol)?'qf-portfolio-asset active':'qf-portfolio-asset'} onClick={()=>{setSelected(v=>v.includes(symbol)?v.filter(x=>x!==symbol):[...v,symbol]);setResult(null);setQubo(null);setMode('equal')}}><span className="qf-asset-check">{selected.includes(symbol)?<Check size={12}/>:i+1}</span><b>{symbol}</b>{a?<><small>μ {(a.expected_return*100).toFixed(1)}%</small><small>σ {(a.volatility*100).toFixed(1)}%</small></>:<small>Dataset-derived statistics</small>}</button>})}</div>
    <div className="qf-portfolio-controls"><div className="slider-control"><div><label>Target cardinality</label><b>{cardinality} assets</b></div><input type="range" min="1" max={Math.max(1,selected.length)} value={Math.min(cardinality,Math.max(1,selected.length))} onChange={e=>setCardinality(+e.target.value)}/></div><div className="slider-control"><div><label>Risk aversion coefficient</label><b>{risk.toFixed(2)} λ</b></div><input type="range" min="0" max="2" step=".05" value={risk} onChange={e=>setRisk(+e.target.value)}/></div></div>
    <button className="execute-button" disabled={busy||selected.length<2||cardinality>selected.length} onClick={execute}><span>{busy?<RefreshCw size={15} className="spin"/>:<Play size={15} fill="currentColor"/>}</span>{busy?'Formulating QUBO & solving…':'Construct optimal portfolio'}<ArrowUpRight size={14}/></button>{error&&<p className="qf-error">{error}</p>}
    <div className="qf-portfolio-hint"><CircleHelp size={14}/> The exact solver enumerates all feasible combinations for this small research instance. It is not a scalable production portfolio optimizer.</div>
   </section>
   <section className="panel"><div className="panel-header"><div><span className="panel-overline">02 / SOLUTION INSPECTOR</span><h3>Allocation output</h3></div><span className="control-badge">{mode==='optimized'?'OPTIMIZED':'PREVIEW'}</span></div>
    {result?<><div className="qf-portfolio-result"><div><small>SELECTED SOLUTION</small><b>{result.selected_assets.join(' · ')}</b></div><div className="qf-portfolio-kpis"><div><span>Expected return</span><b>{(result.expected_return*100).toFixed(2)}%</b></div><div><span>Volatility</span><b>{(result.volatility*100).toFixed(2)}%</b></div><div><span>Objective</span><b>{result.objective_value.toFixed(5)}</b></div><div><span>Combinations</span><b>{result.evaluated_candidates}</b></div></div></div><div className="qf-weight-list">{Object.entries(result.weights).map(([name,w])=><div key={name}><span>{name}</span><div><i style={{width:(w*100)+'%'}}/></div><b>{(w*100).toFixed(1)}%</b></div>)}</div><p className="qf-result-explain">{result.explanation}</p></>:<div className="qf-empty-state"><Target size={26}/><b>No optimization run yet</b><span>Configure the universe and run the exact solver to populate the solution inspector.</span></div>}
    <div className="qf-portfolio-mode"><button className={mode==='equal'?'active':''} onClick={()=>setMode('equal')}>Equal-weight preview</button><button className={mode==='optimized'?'active':''} disabled={!result} onClick={()=>setMode('optimized')}>Optimized weights</button></div>
   </section>
  </div>
  {qubo&&<section className="panel qf-qubo-panel"><div className="panel-header"><div><span className="panel-overline">03 / MATHEMATICAL FORMULATION</span><h3>QUBO coefficient inspector</h3></div><span className="control-badge">BINARY QUADRATIC MODEL</span></div><div className="qf-qubo-meta"><div><small>PENALTY STRENGTH</small><b>{qubo.penalty_strength.toFixed(5)}</b></div><div><small>VARIABLES</small><b>{qubo.variables.length}</b></div><div><small>CONSTRAINT</small><b>{qubo.constraint}</b></div></div><div className="qf-qubo-matrix"><div className="qf-qubo-row head"><span>VARIABLE</span><span>LINEAR COEFFICIENT</span><span>INTERACTIONS</span></div>{qubo.variables.map(v=><div className="qf-qubo-row" key={v}><b>{v}</b><span>{qubo.linear[v].toFixed(5)}</span><span>{qubo.variables.filter(x=>x!==v).map(x=>{const key=[v,x].sort().join('|');return qubo.quadratic[key]===undefined?null:<i key={x}>{x}: {qubo.quadratic[key].toFixed(4)}</i>}).filter(Boolean)}</span></div>)}</div><p className="qf-result-explain">{qubo.convention}</p></section>}
  <div className="qf-portfolio-foot"><Scale size={14}/> Educational optimization research using synthetic statistics. Not investment advice; no real-money execution.</div>
 </div>
}
