import { useState } from 'react'
import { Activity, Atom, Camera, CircleDot, Cpu, Focus, Maximize2, Orbit, RotateCcw, Scan, Waves } from 'lucide-react'
import QuantumScene from './QuantumScene'

type Gate = { id: string; label: string; kind: string; x: number; y: number; color: string; detail: string }
const gates: Gate[] = [
  { id: 'H-01', label: 'H', kind: 'HADAMARD', x: -3.7, y: 1.8, color: '#9b86ff', detail: 'Creates an equal superposition from a computational-basis input. In the circuit model, this is the first state-preparation operation.' },
  { id: 'RY-02', label: 'RY', kind: 'ROTATION', x: -1.8, y: 1.8, color: '#57d9ca', detail: 'Rotates the qubit state around the Bloch-sphere Y axis. The angle is a variational parameter in a parameterized ansatz.' },
  { id: 'CX-03', label: 'CX', kind: 'CONTROLLED-X', x: 0.15, y: 1.8, color: '#e5b66d', detail: 'A controlled-X operation links two qubits. It is a common entangling primitive used to create correlations across a register.' },
  { id: 'RZ-04', label: 'RZ', kind: 'PHASE', x: 2.1, y: 0.9, color: '#69a9ff', detail: 'Applies a phase rotation around the computational Z axis. It changes relative phase without directly changing computational-basis probabilities.' },
  { id: 'M-05', label: 'M', kind: 'MEASUREMENT', x: 4.0, y: -0.9, color: '#ff8cbd', detail: 'Represents measurement of a qubit into a classical bit. The illustrated circuit is a visual specification, not yet an executed QAOA circuit.' },
]
const specs = [
  ['REGISTER', '5 qubits', 'Five horizontal quantum wires'],
  ['GATE SET', '5 operations', 'State prep · rotation · entanglement · readout'],
  ['COUPLING', '2 links', 'Illustrative cross-register connections'],
]
export default function QuantumLab() {
  const [selected, setSelected] = useState<Gate>(gates[2])
  const [sceneKey, setSceneKey] = useState(0)
  const [showLabels, setShowLabels] = useState(true)
  return <div className="qf-lab-page">
    <div className="qf-lab-heading">
      <div><div className="eyebrow"><span className="eyebrow-line" /> QUANTUM CIRCUIT LAB / INTERACTIVE 3D</div><h1>Quantum <em>topology</em> explorer</h1><p>Inspect a five-wire circuit architecture, explore gate primitives in 3D, and examine a companion Bloch-state visualization.</p></div>
      <div className="qf-lab-status"><span className="live-pulse" /> WEBGL SCENE ONLINE <i /> LOCAL RENDER</div>
    </div>
    <div className="qf-lab-stats">{specs.map(([label,value,desc],i)=><div className="qf-lab-stat" key={label}><span>{label}</span><b>{value}</b><small>{desc}</small><i>{String(i+1).padStart(2,'0')}</i></div>)}</div>
    <div className="qf-lab-layout">
      <section className="qf-scene-card">
        <div className="qf-scene-toolbar"><div><span className="panel-overline">LIVE SCENE / 001</span><b>Quantum register · spatial circuit view</b></div><div className="qf-scene-actions"><button onClick={()=>setShowLabels(v=>!v)} className={showLabels?'active':''}><Scan size={13}/>{showLabels?'Labels on':'Labels off'}</button><button onClick={()=>setSceneKey(v=>v+1)}><RotateCcw size={13}/> Reset view</button><span className="qf-scene-resolution"><CircleDot size={10}/> INTERACTIVE</span></div></div>
        <div className={`qf-scene-viewport ${showLabels?'labels-on':'labels-off'}`} key={sceneKey}>
          <QuantumScene mode="lab" onSelectGate={setSelected}/>
          <div className="qf-scene-hud qf-hud-tl"><span>SCENE COORDINATES</span><b>X / Y / Z</b><small>Perspective projection · orbit camera</small></div>
          <div className="qf-scene-hud qf-hud-tr"><span>RENDER PIPELINE</span><b>WEBGL · REALTIME</b><small>Adaptive pixel ratio</small></div>
          <div className="qf-scene-hud qf-hud-bl"><span>INPUT</span><b>DRAG TO ORBIT <i>·</i> SCROLL TO ZOOM</b></div>
          <div className="qf-scene-hud qf-hud-br"><span>STATE VIEW</span><b>BLOCH VECTOR <i>·</i> QUBIT REGISTER</b></div>
          <div className="qf-scene-crosshair"><span/><i/></div>
          <div className="qf-scene-legend"><span><i className="legend-purple"/> STATE PREP</span><span><i className="legend-teal"/> ROTATION</span><span><i className="legend-gold"/> ENTANGLING</span><span><i className="legend-blue"/> PHASE</span></div>
        </div>
        <div className="qf-gate-sequence"><div className="qf-sequence-title"><span>GATE SEQUENCE</span><small>SELECT A GATE TO INSPECT ITS ROLE</small></div><div className="qf-gate-track">{gates.map((gate,i)=><button key={gate.id} onClick={()=>setSelected(gate)} className={selected.id===gate.id?'selected':''} style={{'--gate-color':gate.color} as React.CSSProperties}><b>{gate.label}</b><span>{gate.kind}</span><small>{gate.id}</small>{i<gates.length-1&&<i className="qf-track-link"/>}</button>)}</div></div>
      </section>
      <aside className="qf-inspector-column">
        <section className="panel qf-inspector">
          <div className="panel-header"><div><span className="panel-overline">OBJECT INSPECTOR</span><h3>Gate properties</h3></div><Focus size={16} className="insight-icon"/></div>
          <div className="qf-selected-gate" style={{'--gate-color':selected.color} as React.CSSProperties}><div className="qf-selected-glyph">{selected.label}</div><div><span>{selected.id}</span><b>{selected.kind}</b></div><span className="qf-selected-dot"/></div>
          <p className="qf-gate-description">{selected.detail}</p>
          <div className="qf-property-list"><div><span>OPERATION ID</span><b>{selected.id}</b></div><div><span>GATE FAMILY</span><b>{selected.kind}</b></div><div><span>REGISTER POSITION</span><b>{selected.y>1?'q0 / upper rail':selected.y<0?'q3 / lower rail':'q2 / middle rail'}</b></div><div><span>VISUAL STATE</span><b className="qf-active-state">SELECTED · HIGHLIGHTED</b></div></div>
        </section>
        <section className="panel qf-state-panel">
          <div className="panel-header"><div><span className="panel-overline">STATE GEOMETRY</span><h3>Bloch sphere</h3></div><Orbit size={16} className="insight-icon"/></div>
          <div className="qf-state-mini"><div className="qf-mini-sphere"><div className="qf-mini-equator"/><div className="qf-mini-vector"/></div><div className="qf-state-readout"><span>VECTOR</span><b>|ψ⟩</b><small>Illustrative orientation</small><small>Not a measured state</small></div></div>
          <div className="qf-state-note"><Waves size={13}/> Bloch geometry is a single-qubit representation. The full register requires a multi-qubit state description.</div>
        </section>
        <section className="qf-runtime-card"><div><Cpu size={15}/><b>Rendering locally</b></div><span>NO CLOUD COMPUTE REQUIRED</span><small>Scene interactions are visual exploration. Circuit execution and QAOA integration are separate milestones.</small></section>
      </aside>
    </div>
    <div className="qf-lab-footnote"><Atom size={14}/><span>Research note: this is a detailed interactive circuit visualization and conceptual gate map. It is not presented as a compiled or executed quantum program.</span></div>
  </div>
}
