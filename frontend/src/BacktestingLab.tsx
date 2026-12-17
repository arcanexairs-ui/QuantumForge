import { useEffect, useState } from 'react'
import { Activity, Atom, CalendarClock, BarChart3, CircleAlert, Play, RefreshCw, ShieldCheck } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import BacktestScene from './BacktestScene'

type Dataset={id:string;name:string;symbols:string[];observations:number}
type Metric = { total_return:number; cagr:number; annualized_volatility:number; sharpe_ratio:number; sortino_ratio:number; maximum_drawdown:number; ending_value:number }
type Result = {
  configuration:{assets:string[];strategy_assets:string[];cardinality:number;periods:number;rebalance_every:number;initial_capital:number;data_mode:string}
  strategy:Metric; benchmark:Metric
  timeline:{day:string;strategy_value:number;benchmark_value:number;strategy_drawdown:number;benchmark_drawdown:number;rolling_volatility:number}[]
  methodology:string; limitations:string[]
}
const pct=(v:number)=>(v*100).toFixed(2)+'%'
const ratio=(v:number)=>v.toFixed(2)
const cash=(v:number)=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:0}).format(v)
export default function BacktestingLab(){
  const defaultUniverse=['AURORA','NOVA','PULSE','ORBIT','HELIX','VECTOR']
  const [assets,setAssets]=useState(['AURORA','NOVA','PULSE','ORBIT'])
  const [datasets,setDatasets]=useState<Dataset[]>([])
  const [datasetId,setDatasetId]=useState(()=>localStorage.getItem('qf-active-dataset')??'')
  const [cardinality,setCardinality]=useState(2)
  const [periods,setPeriods]=useState(252)
  const [rebalance,setRebalance]=useState(21)
  const [capital,setCapital]=useState(100000)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [result,setResult]=useState<Result|null>(null)
  useEffect(()=>{fetch('/api/datasets').then(r=>r.json()).then(d=>setDatasets(d.datasets??[])).catch(()=>setDatasets([]))},[])
  const activeDataset=datasets.find(x=>x.id===datasetId)
  const universe=activeDataset?activeDataset.symbols.slice(0,8):defaultUniverse
  const maxPeriods=activeDataset?Math.min(504,activeDataset.observations):504
  useEffect(()=>{const d=datasets.find(x=>x.id===datasetId);if(d){const supported=d.symbols.slice(0,8);setAssets(supported);setCardinality(Math.min(2,supported.length));setPeriods(Math.max(60,Math.min(252,d.observations,504)));setResult(null)}},[datasetId,datasets])
  async function execute(){
    setBusy(true);setError('')
    try{
      const response=await fetch('/api/backtest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({assets,cardinality,periods,rebalance_every:rebalance,initial_capital:capital,dataset_id:datasetId||null})})
      const payload=await response.json()
      if(!response.ok)throw new Error(payload.detail??'Backtest failed')
      setResult(payload)
    }catch(e){setError(e instanceof Error?e.message:'Local API unavailable')}
    finally{setBusy(false)}
  }
  const chart=result?.timeline??[]
  return <div className="qf-backtest-page">
    <div className="qf-backtest-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> HISTORICAL SIMULATION / PORTFOLIO RESEARCH</div><h1>Backtesting <em>Lab</em></h1><p>Replay deterministic return paths, inspect rebalancing effects, and compare a cardinality basket with its broader universe benchmark.</p></div><div className="qf-backtest-badge"><Activity size={13}/> SYNTHETIC SIMULATION</div></div>
    <div className="qf-backtest-banner"><div><Atom size={20}/></div><section><b>Simulation integrity notice</b><span>This is a reproducible synthetic-data exercise, not a historical market backtest. No actual securities, brokerage, or live trading are involved.</span></section><i>ENGINE 004</i></div>
    <section className="panel qf-backtest-config">
      <div className="panel-header"><div><span className="panel-overline">EXPERIMENT DESIGN</span><h3>Backtest configuration</h3></div><span className="control-badge"><ShieldCheck size={12}/> LOCAL & REPRODUCIBLE</span></div>
      <div className="qf-backtest-controls">
        <label className="qf-dataset-selector">ACTIVE DATASET<select value={datasetId} onChange={e=>{const id=e.target.value;setDatasetId(id);if(id)localStorage.setItem('qf-active-dataset',id);else localStorage.removeItem('qf-active-dataset')}}><option value="">Default deterministic universe</option>{datasets.map(d=><option key={d.id} value={d.id}>{d.name} · {d.observations} obs</option>)}</select><small>Backtest paths will be sampled from this saved synthetic dataset. {activeDataset&&activeDataset.symbols.length>8?'The backtest engine supports up to 8 assets; the first 8 dataset symbols are available here.':''}</small></label><div className="qf-backtest-universe"><label>ASSET UNIVERSE <span>{assets.length} SELECTED</span></label><div>{universe.map(a=><button key={a} className={assets.includes(a)?'selected':''} onClick={()=>setAssets(cur=>cur.includes(a)?cur.filter(x=>x!==a):[...cur,a])}>{a}</button>)}</div></div>
        <div className="qf-backtest-slider"><label>STRATEGY CARDINALITY <b>{cardinality}</b></label><input type="range" min="1" max={Math.max(1,assets.length)} value={Math.min(cardinality,Math.max(1,assets.length))} disabled={!assets.length} onChange={e=>setCardinality(Number(e.target.value))}/><small>Uses the first {cardinality} selected assets as an equal-weight basket.</small></div>
        <div className="qf-backtest-slider"><label>SIMULATION WINDOW <b>{periods} DAYS</b></label><input type="range" min="60" max={Math.max(60,maxPeriods)} step="1" value={Math.min(periods,Math.max(60,maxPeriods))} onChange={e=>setPeriods(Number(e.target.value))}/><small>Trading-day observations · annualization = 252 days. {activeDataset?`${activeDataset.observations} observations available in this dataset.`:'Default synthetic path supports up to 504 observations.'}</small></div>
        <div className="qf-backtest-slider"><label>REBALANCE INTERVAL <b>{rebalance} DAYS</b></label><input type="range" min="1" max="63" value={rebalance} onChange={e=>setRebalance(Number(e.target.value))}/><small>Both portfolios reset to equal weights at this interval.</small></div>
        <div className="qf-backtest-slider"><label>STARTING SIMULATION CAPITAL <b>₹{cash(capital)}</b></label><input type="range" min="10000" max="1000000" step="10000" value={capital} onChange={e=>setCapital(Number(e.target.value))}/><small>Illustrative units only; no funds are used.</small></div>
      </div>
      <button className="qf-backtest-run" onClick={execute} disabled={busy||assets.length<2||cardinality>assets.length}><span>{busy?<RefreshCw size={15} className="spin"/>:<Play size={15}/>}</span>{busy?'Running deterministic simulation…':'Run backtest simulation'}<BarChart3 size={16}/></button>
      {error&&<div className="qf-backtest-error"><CircleAlert size={14}/>{error}. Check that the local API is running.</div>}
    </section>
    {result?<>
      <div className="qf-backtest-results-head"><div><span className="panel-overline">MEASURED SIMULATION OUTPUT</span><h2>Performance diagnostics</h2></div><span>{result.configuration.periods} OBSERVATIONS · REBALANCE EVERY {result.configuration.rebalance_every} DAYS</span></div>
      <div className="qf-backtest-metrics">
        {[
          ['TOTAL RETURN',pct(result.strategy.total_return),'Benchmark '+pct(result.benchmark.total_return)],
          ['ANNUALIZED VOLATILITY',pct(result.strategy.annualized_volatility),'Benchmark '+pct(result.benchmark.annualized_volatility)],
          ['MAXIMUM DRAWDOWN',pct(result.strategy.maximum_drawdown),'Benchmark '+pct(result.benchmark.maximum_drawdown)],
          ['SHARPE RATIO',ratio(result.strategy.sharpe_ratio),'Benchmark '+ratio(result.benchmark.sharpe_ratio)],
        ].map(([label,value,sub])=><div className="metric-card" key={label}><div className="metric-top"><span className="metric-icon"><Activity size={16}/></span><span className="metric-trend">SIMULATED</span></div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-change">{sub}</div></div>)}
      </div>
      <section className="panel qf-backtest-trajectory"><div className="panel-header"><div><span className="panel-overline">SPATIAL PERFORMANCE VIEW</span><h3>Capital trajectory field</h3></div><span className="muted-label">INTERACTIVE THREE.JS SCENE</span></div><BacktestScene data={chart}/></section>
      <section className="panel qf-backtest-chart-panel"><div className="panel-header"><div><span className="panel-overline">CUMULATIVE VALUE</span><h3>Portfolio growth comparison</h3></div><span className="muted-label">SIMULATION UNITS</span></div><div className="qf-backtest-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><defs><linearGradient id="strategyFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#a99aff" stopOpacity={.3}/><stop offset="95%" stopColor="#a99aff" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#26334a" strokeDasharray="3 4"/><XAxis dataKey="day" tick={{fill:'#7f8da5',fontSize:8}} interval={Math.max(1,Math.floor(chart.length/8))}/><YAxis tick={{fill:'#7f8da5',fontSize:8}} tickFormatter={v=>Math.round(v/1000)+'k'} width={38}/><Tooltip contentStyle={{background:'#10192a',border:'1px solid #394762',borderRadius:7,color:'#e1e7f3',fontSize:10}} formatter={(v:any)=>'₹'+cash(Number(v))}/><Area type="monotone" dataKey="strategy_value" name="Strategy basket" stroke="#a99aff" fill="url(#strategyFill)" strokeWidth={2}/><Line type="monotone" dataKey="benchmark_value" name="Universe benchmark" stroke="#5bd8c5" strokeWidth={1.7} dot={false}/></AreaChart></ResponsiveContainer></div></section>
      <div className="qf-backtest-lower-grid">
        <section className="panel"><div className="panel-header"><div><span className="panel-overline">DOWNSIDE ANALYSIS</span><h3>Drawdown profile</h3></div></div><div className="qf-backtest-chart small"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chart}><CartesianGrid stroke="#26334a" strokeDasharray="3 4"/><XAxis dataKey="day" tick={{fill:'#7f8da5',fontSize:7}} interval={Math.max(1,Math.floor(chart.length/6))}/><YAxis tick={{fill:'#7f8da5',fontSize:7}} tickFormatter={v=>(v*100).toFixed(0)+'%'} width={35}/><Tooltip contentStyle={{background:'#10192a',border:'1px solid #394762',fontSize:9}} formatter={(v:any)=>pct(Number(v))}/><Area type="monotone" dataKey="strategy_drawdown" name="Strategy drawdown" stroke="#e88da7" fill="#e88da7" fillOpacity={.13}/><Line type="monotone" dataKey="benchmark_drawdown" name="Benchmark drawdown" stroke="#5bd8c5" dot={false}/></AreaChart></ResponsiveContainer></div></section>
        <section className="panel"><div className="panel-header"><div><span className="panel-overline">VOLATILITY REGIME</span><h3>21-day rolling volatility</h3></div></div><div className="qf-backtest-chart small"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart}><CartesianGrid stroke="#26334a" strokeDasharray="3 4"/><XAxis dataKey="day" tick={{fill:'#7f8da5',fontSize:7}} interval={Math.max(1,Math.floor(chart.length/6))}/><YAxis tick={{fill:'#7f8da5',fontSize:7}} tickFormatter={v=>(v*100).toFixed(0)+'%'} width={35}/><Tooltip contentStyle={{background:'#10192a',border:'1px solid #394762',fontSize:9}} formatter={(v:any)=>pct(Number(v))}/><Line type="monotone" dataKey="rolling_volatility" name="Rolling volatility" stroke="#a99aff" dot={false} strokeWidth={1.8}/></LineChart></ResponsiveContainer></div></section>
      </div>
      <section className="panel qf-backtest-metric-table"><div className="panel-header"><div><span className="panel-overline">RISK-ADJUSTED COMPARISON</span><h3>Strategy vs universe benchmark</h3></div><span className="muted-label">SAME REBALANCE RULE</span></div><div className="qf-backtest-table"><div><b>METRIC</b><b>STRATEGY BASKET</b><b>UNIVERSE BENCHMARK</b></div>{[['CAGR',pct(result.strategy.cagr),pct(result.benchmark.cagr)],['Sortino ratio',ratio(result.strategy.sortino_ratio),ratio(result.benchmark.sortino_ratio)],['Maximum drawdown',pct(result.strategy.maximum_drawdown),pct(result.benchmark.maximum_drawdown)],['Ending simulation value','₹'+cash(result.strategy.ending_value),'₹'+cash(result.benchmark.ending_value)]].map(row=><div key={row[0]}><span>{row[0]}</span><b>{row[1]}</b><b>{row[2]}</b></div>)}</div></section>
      <div className="qf-backtest-caveat"><ShieldCheck size={15}/><p>{result.methodology}<br/><b>Limitations:</b> {result.limitations.join(' ')}</p></div>
    </>:<div className="qf-backtest-empty"><CalendarClock size={28}/><b>Awaiting simulation parameters</b><span>Configure the experiment and run it to generate the return path, risk statistics, drawdown profile and benchmark comparison. No sample performance figures are pre-filled.</span></div>}
    <footer className="footer"><span>QUANTUMFORGE · BACKTEST WORKBENCH</span><span>SYNTHETIC DATA · LOCAL COMPUTE · EDUCATIONAL ONLY</span></footer>
  </div>
}
