import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
const QuantumScene = lazy(() => import('./QuantumScene'))
const QuantumLab = lazy(() => import('./QuantumLab'))
const BenchmarkLab = lazy(() => import('./BenchmarkLab'))
const RiskAnalytics = lazy(() => import('./RiskAnalytics'))
const BacktestingLab = lazy(() => import('./BacktestingLab'))
const DataFoundry = lazy(() => import('./DataFoundry'))
const ExperimentRegistry = lazy(() => import('./ExperimentRegistry'))
const AmbientResearchScene = lazy(() => import('./AmbientResearchScene'))
const ValidationLab = lazy(() => import('./ValidationLab'))
const QAOAResearchLab = lazy(() => import('./QAOAResearchLab'))
const AlgorithmComparisonLab = lazy(() => import('./AlgorithmComparisonLab'))
const PortfolioConstruction = lazy(() => import('./PortfolioConstruction'))
const MarketDataLab = lazy(() => import('./MarketDataLab'))
const OptimizerRuns = lazy(() => import('./OptimizerRuns'))
const CommandCenter = lazy(() => import('./CommandCenter'))
const SettingsDocumentation = lazy(() => import('./SettingsDocumentation'))
import WorkspaceErrorBoundary from './WorkspaceErrorBoundary'
import {
  Activity, ArrowDownRight, ArrowUpRight, Atom, Bell, ChevronDown,
  CircleHelp, Command, Cpu, Database, FlaskConical, Gauge, Layers3, LayoutDashboard,
  LineChart, Network, Play, RefreshCw, Settings2, ShieldCheck, SlidersHorizontal,
  Sparkles, Target, Waves, Zap,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'

type Asset = { symbol: string; expected_return: number; volatility: number }
type OptimizeResult = {
  selected_assets: string[]; bitstring: string; objective_value: number
  expected_return: number; volatility: number; cardinality: number
  method: string; evaluated_candidates: number; weights: Record<string, number>; explanation: string
}
type QAOAResult = {
  selected_assets: string[]; bitstring: string; expected_return: number; volatility: number
  method: string; simulator: string; shots: number; parameter_evaluations: number
  gamma: number; beta: number; expected_qubo_energy: number; feasible_shots: number
  feasible_probability: number; matches_exact_sample: boolean
  exact_reference: { selected_assets: string[]; bitstring: string; objective_value: number }
  histogram: { bitstring: string; probability: number; count: number; energy: number; feasible: boolean }[]
  explanation: string
}
type PricePoint = { day: string; price: number }

const nav = [
  { label: 'Command Center', icon: LayoutDashboard },
  { label: 'Market & Data Lab', icon: Database },
  { label: 'Portfolio Construction', icon: Layers3 },
  { label: 'Quantum Circuit Lab', icon: Atom },
  { label: 'QAOA Research Lab', icon: Waves },
  { label: 'Algorithm Comparison Lab', icon: Network },
  { label: 'Optimizer Runs', icon: Cpu },
  { label: 'Classical vs Quantum', icon: Network },
  { label: 'Risk Analytics', icon: Gauge },
  { label: 'Backtesting Lab', icon: LineChart },
  { label: 'Data Foundry', icon: Database },
  { label: 'Model Validation Lab', icon: Activity },
  { label: 'Experiment Registry', icon: FlaskConical },
  { label: 'Settings & Docs', icon: Settings2 },
]

const money = (value: number) => `${(value * 100).toFixed(2)}%`
const fallbackAssets: Asset[] = [
  { symbol: 'AURORA', expected_return: 0.181, volatility: 0.191 },
  { symbol: 'NOVA', expected_return: 0.121, volatility: 0.143 },
  { symbol: 'PULSE', expected_return: 0.229, volatility: 0.286 },
  { symbol: 'ORBIT', expected_return: 0.086, volatility: 0.111 },
  { symbol: 'HELIX', expected_return: 0.154, volatility: 0.221 },
  { symbol: 'VECTOR', expected_return: 0.139, volatility: 0.174 },
]

function App() {
  const [active, setActive] = useState('Command Center')
  const [assets, setAssets] = useState<Asset[]>(fallbackAssets)
  const [prices, setPrices] = useState<Record<string, PricePoint[]>>({})
  const [selected, setSelected] = useState(['AURORA', 'NOVA', 'PULSE'])
  const [cardinality, setCardinality] = useState(2)
  const [risk, setRisk] = useState(0.35)
  const [result, setResult] = useState<OptimizeResult | null>(null)
  const [qaoaResult, setQaoaResult] = useState<QAOAResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [qaoaLoading, setQaoaLoading] = useState(false)
  const [apiOnline, setApiOnline] = useState(false)
  const [apiMessage, setApiMessage] = useState('Connecting to local engine')

  useEffect(() => {
    Promise.all([
      fetch('/api/health').then(r => { if (!r.ok) throw new Error('API unavailable'); return r.json() }),
      fetch('/api/assets').then(r => r.json()),
      fetch('/api/prices').then(r => r.json()),
    ]).then(([health, assetData, priceData]) => {
      setApiOnline(health.status === 'ok')
      setApiMessage('Local engine connected')
      setAssets(assetData.assets)
      setPrices(priceData.prices)
    }).catch(() => {
      setApiOnline(false)
      setApiMessage('Preview mode · start the local API to enable live calculations')
    })
  }, [])

  const chartData = useMemo(() => {
    const first = prices[selected[0]] ?? []
    return first.map((point, index) => ({
      day: point.day,
      ...Object.fromEntries(selected.map(symbol => [symbol, prices[symbol]?.[index]?.price ?? 0])),
    }))
  }, [prices, selected])

  async function runOptimizer() {
    setLoading(true)
    try {
      const response = await fetch('/api/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assets: selected, cardinality, risk_aversion: risk }),
      })
      if (!response.ok) throw new Error((await response.json()).detail ?? 'Optimization failed')
      setResult(await response.json())
    } catch (error) {
      setApiMessage(error instanceof Error ? error.message : 'Unable to reach local engine')
    } finally {
      setLoading(false)
    }
  }

  async function runQAOA() {
    setQaoaLoading(true)
    try {
      const response = await fetch('/api/qaoa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assets: selected, cardinality, risk_aversion: risk, shots: 2048, grid_points: 18, seed: 2026 }),
      })
      if (!response.ok) {
        const payload = await response.json()
        throw new Error(payload.detail ?? 'QAOA simulation failed')
      }
      setQaoaResult(await response.json())
    } catch (error) {
      setApiMessage(error instanceof Error ? error.message : 'Unable to run QAOA simulation')
    } finally {
      setQaoaLoading(false)
    }
  }

  const bestReturn = result?.expected_return ?? 0.164
  const bestVol = result?.volatility ?? 0.121
  const chartSymbols = selected.length ? selected : ['AURORA']

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Atom size={22} strokeWidth={1.7} /></div>
          <div><strong>QUANTUM<span>FORGE</span></strong><small>RESEARCH SYSTEMS</small></div>
        </div>
        <div className="workspace-switch"><div className="workspace-icon">Q</div><div><b>Personal workspace</b><small>Local environment</small></div><ChevronDown size={14} /></div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav">
          {nav.map(item => {
            const Icon = item.icon
            return <button key={item.label} type="button" aria-label={item.label} title={item.label} aria-current={active === item.label ? 'page' : undefined} className={active === item.label ? 'nav-item active' : 'nav-item'} onClick={() => setActive(item.label)}>
              <Icon size={17} strokeWidth={1.8} /><span>{item.label}</span>{item.label === 'Quantum Circuit Lab' && <i className="nav-tag">LAB</i>}
            </button>
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="compute-card"><div className="compute-orb"><Atom size={17} /></div><div><b>Local compute</b><small>Classical engine ready</small></div><span className="status-dot" /></div>
          <div className="profile"><div className="avatar">QF</div><div><b>Researcher</b><small>Community edition</small></div><CircleHelp size={16} /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">WORKSPACE <span>/</span> <b>{active.toUpperCase()}</b></div>
          <div className="top-actions"><div className={apiOnline ? 'connection online' : 'connection'}><span />{apiMessage}</div><button className="icon-button" aria-label="Notifications"><Bell size={17} /></button><div className="top-avatar">R</div></div>
        </header>

        <div className="page-content">
          <WorkspaceErrorBoundary key={active} workspace={active} onReturn={() => setActive("Command Center")}>
          <Suspense fallback={<div className="workspace-loading" role="status">Loading workspace…</div>}>
          {active === 'Command Center' ? <CommandCenter onNavigate={setActive} /> : active === 'Optimizer Runs' ? <OptimizerRuns /> : active === 'Market & Data Lab' ? <MarketDataLab /> : active === 'Portfolio Construction' ? <PortfolioConstruction /> : active === 'Quantum Circuit Lab' ? <QuantumLab /> : active === 'Classical vs Quantum' ? <BenchmarkLab /> : active === 'Risk Analytics' ? <RiskAnalytics /> : active === 'Backtesting Lab' ? <BacktestingLab /> : active === 'Data Foundry' ? <DataFoundry /> : active === 'Model Validation Lab' ? <ValidationLab /> : active === 'QAOA Research Lab' ? <QAOAResearchLab /> : active === 'Algorithm Comparison Lab' ? <AlgorithmComparisonLab /> : active === 'Experiment Registry' ? <ExperimentRegistry /> : active === 'Settings & Docs' ? <SettingsDocumentation /> : <>
          <AmbientResearchScene label={active.toUpperCase() + ' · LIVE INTERACTIVE MODEL SPACE'} />
          <section className="welcome-row">
            <div><div className="eyebrow"><span className="eyebrow-line" /> QUANTUM COMPUTING × PORTFOLIO THEORY</div><h1>{active === 'Command Center' ? <>Command <em>Center</em></> : active}</h1><p className="subtitle">Explore the optimization frontier. Build, simulate, and benchmark constrained portfolios.</p></div>
            <div className="run-meta"><span className="live-pulse" /> RESEARCH ENVIRONMENT <span className="meta-divider" /> BUILD 0.1.0</div>
          </section>

          <section className="hero-panel">
            <div className="hero-copy"><div className="hero-kicker"><Sparkles size={13} /> EXPERIMENT SERIES / 001</div><h2>Where classical<br />meets the <span>quantum.</span></h2><p>A controlled environment to investigate combinatorial portfolio optimization — from mathematical formulation to quantum circuit simulation.</p><div className="hero-actions"><button className="primary-button" onClick={() => { setActive('Portfolio Construction'); document.getElementById('optimizer')?.scrollIntoView({ behavior: 'smooth' }) }}><Play size={15} fill="currentColor" /> Configure experiment</button><button className="text-button" onClick={() => setActive('Quantum Circuit Lab')}>Explore the lab <ArrowUpRight size={15} /></button></div></div>
            <div className="hero-visual"><QuantumScene mode="hero" /></div>
            <div className="hero-index">QF<span> / </span>001</div>
          </section>

          <div className="section-heading"><div><span className="section-index">01</span><h3>System overview</h3></div><span className="muted-label">SYNTHETIC DATASET · 252 OBSERVATIONS</span></div>
          <section className="metrics-grid">
            <Metric icon={<Activity size={17} />} label="Expected portfolio return" value={money(bestReturn)} change="Annualized estimate" tone="positive" />
            <Metric icon={<Gauge size={17} />} label="Portfolio volatility" value={money(bestVol)} change="Annualized estimate" tone="neutral" />
            <Metric icon={<Target size={17} />} label="Selected assets" value={String(result?.cardinality ?? cardinality).padStart(2, '0')} change={result ? 'Exact feasible solution' : 'Target cardinality'} tone="neutral" />
            <Metric icon={<Zap size={17} />} label="Combinations evaluated" value={String(result?.evaluated_candidates ?? 3)} change="Exact classical baseline" tone="positive" />
          </section>

          <div className="two-column">
            <section className="panel market-panel">
              <div className="panel-header"><div><span className="panel-overline">MARKET INTELLIGENCE</span><h3>Sample price trajectories</h3></div><button className="subtle-button" onClick={() => setActive('Market & Data Lab')}>Open data lab <ArrowUpRight size={13} /></button></div>
              <div className="chart-legend">{chartSymbols.map((symbol, index) => <span key={symbol}><i className={`legend-dot dot-${index % 4}`} />{symbol}</span>)}</div>
              <div className="chart-wrap">{chartData.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData}><defs>{chartSymbols.map((symbol, index) => <linearGradient key={symbol} id={`fill-${index}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopOpacity={0.22} /><stop offset="95%" stopOpacity={0} /></linearGradient>)}</defs><CartesianGrid strokeDasharray="3 5" stroke="#20283a" vertical={false} /><XAxis dataKey="day" tick={{ fill: '#66728a', fontSize: 10 }} axisLine={false} tickLine={false} interval={14} /><YAxis tick={{ fill: '#66728a', fontSize: 10 }} axisLine={false} tickLine={false} width={38} /><Tooltip contentStyle={{ background: '#101727', border: '1px solid #29354b', borderRadius: 10, color: '#e9efff' }} /><Area type="monotone" dataKey={chartSymbols[0]} stroke="#8b7cff" fill="url(#fill-0)" strokeWidth={2} dot={false} />{chartSymbols.slice(1).map((symbol, index) => <Area key={symbol} type="monotone" dataKey={symbol} stroke={['#50d9c4', '#e8b66b', '#6da8ff'][index % 3]} fill="none" strokeWidth={1.6} dot={false} />)}</AreaChart></ResponsiveContainer> : <div className="chart-empty">Connect the local API to load deterministic sample price paths.</div>}</div>
              <div className="chart-foot"><span><i className="tiny-dot" /> SIMULATED PRICE SERIES</span><span>90 PERIODS <span className="foot-separator">·</span> NORMALIZED START = 100</span></div>
            </section>

            <section className="panel allocation-panel" id="optimizer">
              <div className="panel-header"><div><span className="panel-overline">EXPERIMENT CONTROLS</span><h3>Portfolio optimizer</h3></div><span className="control-badge"><SlidersHorizontal size={12} /> CONFIG</span></div>
              <p className="panel-description">Define a small binary portfolio and evaluate its exact classical optimum.</p>
              <div className="control-label">ASSET UNIVERSE <span>{selected.length} SELECTED</span></div>
              <div className="asset-pills">{assets.map(asset => <button key={asset.symbol} className={selected.includes(asset.symbol) ? 'asset-pill selected' : 'asset-pill'} onClick={() => setSelected(current => current.includes(asset.symbol) ? current.filter(s => s !== asset.symbol) : [...current, asset.symbol])}>{selected.includes(asset.symbol) && <span>✓</span>}{asset.symbol}</button>)}</div>
              <div className="slider-control"><div><label>Target cardinality</label><b>{cardinality} <small>assets</small></b></div><input type="range" min="1" max={Math.max(1, selected.length)} value={Math.min(cardinality, Math.max(1, selected.length))} onChange={event => setCardinality(Number(event.target.value))} disabled={selected.length < 1} /></div>
              <div className="slider-control"><div><label>Risk aversion</label><b>{risk.toFixed(2)} <small>λ coefficient</small></b></div><input type="range" min="0" max="2" step="0.05" value={risk} onChange={event => setRisk(Number(event.target.value))} /></div>
              <button className="execute-button" onClick={runOptimizer} disabled={loading || selected.length < 2 || cardinality > selected.length}><span>{loading ? <RefreshCw size={16} className="spin" /> : <Play size={15} fill="currentColor" />}</span>{loading ? 'Running exact solver…' : 'Run optimization'}<ArrowUpRight size={15} /></button>
              {result && <div className="result-callout"><div className="result-top"><ShieldCheck size={15} /> EXACT CLASSICAL RESULT <span>{result.evaluated_candidates} candidates</span></div><b>{result.selected_assets.join('  /  ')}</b><p>{result.explanation}</p></div>}
              <button className="qaoa-execute-button" onClick={runQAOA} disabled={qaoaLoading || selected.length < 2 || cardinality > selected.length}>
                <span>{qaoaLoading ? <RefreshCw size={15} className="spin" /> : <Atom size={15} />}</span>
                {qaoaLoading ? 'Simulating QAOA statevector…' : 'Run QAOA simulation'}
                <ArrowUpRight size={14} />
              </button>
              {qaoaResult && <div className="qaoa-result">
                <div className="qaoa-result-head"><span><Atom size={14}/> DEPTH-1 QAOA · STATEVECTOR</span><i>{(qaoaResult.feasible_probability * 100).toFixed(1)}% FEASIBLE</i></div>
                <div className="qaoa-result-main">
                  <div><small>BEST FEASIBLE SAMPLE</small><b>{qaoaResult.selected_assets.length ? qaoaResult.selected_assets.join(' / ') : 'No feasible sample'}</b></div>
                  <div><small>BITSTRING</small><b className="qaoa-bitstring">{qaoaResult.bitstring || '—'}</b></div>
                </div>
                <div className="qaoa-result-stats"><span>{qaoaResult.shots.toLocaleString()} shots</span><span>{qaoaResult.parameter_evaluations} parameter evaluations</span><span>{qaoaResult.matches_exact_sample ? 'Matched exact sample' : 'Different from exact optimum'}</span></div>
                <div className="qaoa-histogram">{qaoaResult.histogram.slice(0, 6).map(item => <div className="qaoa-bar-row" key={item.bitstring}><b>{item.bitstring}</b><div><i style={{width: `${Math.max(2, item.probability * 100)}%`}} /></div><span>{(item.probability * 100).toFixed(1)}%</span><em className={item.feasible ? 'feasible' : ''}>{item.feasible ? 'FEASIBLE' : 'PENALTY'}</em></div>)}</div>
                <p>{qaoaResult.explanation}</p>
              </div>}
              <div className="control-foot"><ShieldCheck size={13} /> No trades. No brokerage. Local research simulation only.</div>
            </section>
          </div>

          <section className="bottom-grid">
            <div className="panel table-panel"><div className="panel-header"><div><span className="panel-overline">UNIVERSE MONITOR</span><h3>Asset characteristics</h3></div><span className="muted-label">ANNUALIZED</span></div><div className="asset-table"><div className="table-head"><span>ASSET</span><span>EXPECTED RETURN</span><span>VOLATILITY</span><span>STATUS</span></div>{assets.map(asset => <div className="table-row" key={asset.symbol}><b><span className="asset-symbol">{asset.symbol.slice(0, 1)}</span>{asset.symbol}</b><span className="return-value">{money(asset.expected_return)}</span><span>{money(asset.volatility)}</span><span className="available"><i /> AVAILABLE</span></div>)}</div></div>
            <div className="panel insight-panel"><div className="panel-header"><div><span className="panel-overline">RESEARCH NOTE</span><h3>What this experiment means</h3></div><Command size={17} className="insight-icon" /></div><div className="insight-content"><div className="insight-mark"><Atom size={19} /></div><p>Portfolio selection can be represented as a <b>binary quadratic optimization</b> problem. Quantum algorithms such as QAOA offer a way to explore approximate solutions — but a local simulator is not evidence of a practical quantum advantage.</p><button className="text-button" onClick={() => setActive('Classical vs Quantum')}>Read benchmark methodology <ArrowUpRight size={14} /></button></div></div>
          </section>
          <footer className="footer"><span>QUANTUMFORGE <i>·</i> OPEN RESEARCH WORKBENCH</span><span>LOCAL-FIRST <i>·</i> SYNTHETIC DATA <i>·</i> NO FINANCIAL ADVICE</span></footer>
          </>}
          </Suspense>
          </WorkspaceErrorBoundary>
        </div>
      </main>
    </div>
  )
}

function Metric({ icon, label, value, change, tone }: { icon: ReactNode; label: string; value: string; change: string; tone: string }) {
  return <div className="metric-card"><div className="metric-top"><span className="metric-icon">{icon}</span><span className={`metric-trend ${tone}`}>{tone === 'positive' ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}{tone === 'positive' ? 'TRACKED' : 'ESTIMATE'}</span></div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-change">{change}</div></div>
}

export default App
