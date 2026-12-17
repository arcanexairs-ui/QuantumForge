import { useMemo, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Grid, Html, Line, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'

type Gate = { id: string; label: string; kind: string; x: number; y: number; color: string; detail: string }
type QuantumSceneProps = { mode?: 'hero' | 'lab'; onSelectGate?: (gate: Gate) => void }

const gateSet: Gate[] = [
  { id: 'H-01', label: 'H', kind: 'HADAMARD', x: -3.7, y: 1.8, color: '#9b86ff', detail: 'Creates an equal superposition from a computational-basis input.' },
  { id: 'RY-02', label: 'RY', kind: 'ROTATION', x: -1.8, y: 1.8, color: '#57d9ca', detail: 'Rotates the qubit state around the Bloch-sphere Y axis.' },
  { id: 'CX-03', label: 'CX', kind: 'CONTROLLED-X', x: 0.15, y: 1.8, color: '#e5b66d', detail: 'Entangles a control qubit with a target through a conditional bit flip.' },
  { id: 'RZ-04', label: 'RZ', kind: 'PHASE', x: 2.1, y: 0.9, color: '#69a9ff', detail: 'Applies a phase rotation around the computational Z axis.' },
  { id: 'M-05', label: 'M', kind: 'MEASUREMENT', x: 4.0, y: -0.9, color: '#ff8cbd', detail: 'Maps the final state to a classical measurement outcome.' },
]

function GateBlock({ gate, active, onSelect }: { gate: Gate; active: boolean; onSelect: (gate: Gate) => void }) {
  const ref = useRef<THREE.Group>(null!)
  const [hovered, setHovered] = useState(false)
  useFrame((state) => {
    if (!ref.current) return
    const target = hovered || active ? 1.14 : 1
    const next = THREE.MathUtils.damp(ref.current.scale.x, target, 8, state.clock.getDelta())
    ref.current.scale.setScalar(next)
    ref.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.65 + gate.x) * 0.055
  })
  return (
    <group ref={ref} position={[gate.x, gate.y, 0.08]}>
      <mesh castShadow receiveShadow onClick={(event) => { event.stopPropagation(); onSelect(gate) }}
        onPointerOver={(event) => { event.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHovered(false); document.body.style.cursor = 'auto' }}>
        <boxGeometry args={[0.78, 0.72, 0.28]} />
        <meshPhysicalMaterial color={gate.color} emissive={gate.color} emissiveIntensity={active ? 0.75 : hovered ? 0.52 : 0.2}
          roughness={0.24} metalness={0.58} clearcoat={1} clearcoatRoughness={0.12} />
      </mesh>
      <mesh position={[0, 0, 0.151]}>
        <planeGeometry args={[0.63, 0.55]} />
        <meshBasicMaterial color="#0c1020" transparent opacity={0.88} />
      </mesh>
      <Html position={[0, 0, 0.18]} center distanceFactor={8} style={{ pointerEvents: 'none' }}>
        <div className={`qf-gate-face ${active ? 'is-active' : ''}`} style={{ color: gate.color }}>
          <b>{gate.label}</b><small>{gate.id}</small>
        </div>
      </Html>
      <mesh position={[0, -0.52, 0]}>
        <boxGeometry args={[0.54, 0.025, 0.025]} />
        <meshBasicMaterial color={gate.color} transparent opacity={0.9} />
      </mesh>
      {active && <pointLight color={gate.color} intensity={1.7} distance={2.4} />}
    </group>
  )
}

function CircuitRails() {
  const ys = [2.35, 1.18, 0, -1.18, -2.35]
  return <group>
    {ys.map((y, i) => <group key={i}>
      <Line points={[[-5.1, y, 0], [5.1, y, 0]]} color={i % 2 ? '#4e8eab' : '#8c7ce3'} lineWidth={1.25} transparent opacity={0.7} />
      <mesh position={[-5.22, y, 0]}><sphereGeometry args={[0.075, 16, 16]} /><meshStandardMaterial color="#6fe0d0" emissive="#6fe0d0" emissiveIntensity={1.1} /></mesh>
      <Html position={[-5.7, y, 0]} center distanceFactor={9} style={{ pointerEvents: 'none' }}>
        <div className="qf-wire-label">q{i}</div>
      </Html>
      <mesh position={[5.18, y, 0]}><sphereGeometry args={[0.045, 12, 12]} /><meshBasicMaterial color="#a69aff" /></mesh>
    </group>)}
  </group>
}

function EntanglementLinks() {
  const links = useMemo(() => [
    new THREE.CatmullRomCurve3([new THREE.Vector3(0.15, 1.8, 0.08), new THREE.Vector3(0.15, 0.65, 0.75), new THREE.Vector3(0.15, -0.5, 0.08)]),
    new THREE.CatmullRomCurve3([new THREE.Vector3(-1.8, 1.18, 0.08), new THREE.Vector3(-1.2, 0.55, 0.7), new THREE.Vector3(-0.6, 0, 0.08)]),
  ], [])
  return <group>{links.map((curve, i) => <mesh key={i}>
    <tubeGeometry args={[curve, 36, 0.018, 8, false]} />
    <meshBasicMaterial color={i ? '#52d9c6' : '#a38bff'} transparent opacity={0.85} />
  </mesh>)}</group>
}

function BlochSphere() {
  const vector = useRef<THREE.Group>(null!)
  useFrame((state) => {
    if (vector.current) {
      vector.current.rotation.y = state.clock.elapsedTime * 0.34
      vector.current.rotation.z = Math.sin(state.clock.elapsedTime * 0.5) * 0.12
    }
  })
  return <group position={[6.65, 0.15, -0.15]}>
    <mesh>
      <sphereGeometry args={[1.08, 48, 32]} />
      <meshPhysicalMaterial color="#172644" metalness={0.28} roughness={0.22} transparent opacity={0.24} transmission={0.22} />
    </mesh>
    <mesh>
      <sphereGeometry args={[1.09, 32, 24]} />
      <meshBasicMaterial color="#7892d9" wireframe transparent opacity={0.36} />
    </mesh>
    {[0, Math.PI / 2, Math.PI / 3].map((rotation, i) => <mesh key={i} rotation={[rotation, 0, 0]}>
      <torusGeometry args={[1.1, 0.008, 8, 80]} />
      <meshBasicMaterial color={i === 1 ? '#52d9c6' : '#8d80ff'} transparent opacity={0.8} />
    </mesh>)}
    <Line points={[[0, -1.32, 0], [0, 1.32, 0]]} color="#8190b6" lineWidth={1} />
    <Line points={[[-1.32, 0, 0], [1.32, 0, 0]]} color="#8190b6" lineWidth={1} />
    <Line points={[[0, 0, -1.32], [0, 0, 1.32]]} color="#8190b6" lineWidth={1} />
    <group ref={vector}>
      <Line points={[[0, 0, 0], [0.36, 0.74, 0.38]]} color="#ffbd73" lineWidth={3} />
      <mesh position={[0.36, 0.74, 0.38]}><coneGeometry args={[0.085, 0.24, 16]} /><meshBasicMaterial color="#ffbd73" /></mesh>
      <mesh position={[0.36, 0.74, 0.38]}><sphereGeometry args={[0.055, 16, 16]} /><meshBasicMaterial color="#fff0ce" /></mesh>
    </group>
    <Html position={[0, -1.58, 0]} center distanceFactor={9}>
      <div className="qf-bloch-caption">STATE VECTOR · |ψ⟩</div>
    </Html>
  </group>
}

function ParticleField({ count = 560 }: { count?: number }) {
  const points = useMemo(() => {
    const values = new Float32Array(count * 3)
    let seed = 712367
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    for (let i = 0; i < count; i++) {
      const radius = 4 + random() * 8
      const angle = random() * Math.PI * 2
      values[i * 3] = Math.cos(angle) * radius
      values[i * 3 + 1] = (random() - 0.5) * 8
      values[i * 3 + 2] = Math.sin(angle) * radius - 2
    }
    return values
  }, [count])
  const ref = useRef<THREE.Points>(null!)
  useFrame((state) => { if (ref.current) ref.current.rotation.y = state.clock.elapsedTime * 0.012 })
  return <points ref={ref}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} count={count} itemSize={3} /></bufferGeometry>
    <pointsMaterial color="#8198db" size={0.025} transparent opacity={0.52} sizeAttenuation depthWrite={false} />
  </points>
}

function Core({ compact = false }: { compact?: boolean }) {
  const group = useRef<THREE.Group>(null!)
  useFrame((state, delta) => {
    if (group.current) {
      group.current.rotation.y += delta * 0.2
      group.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.25) * 0.12
    }
  })
  return <group ref={group} scale={compact ? 0.7 : 1} position={compact ? [0, 0, 0] : [0, 0, -2.4]}>
    <Float speed={1.2} rotationIntensity={0.12} floatIntensity={0.16}>
      <mesh>
        <icosahedronGeometry args={[0.75, 2]} />
        <meshPhysicalMaterial color="#6355bb" emissive="#4533a8" emissiveIntensity={0.65} metalness={0.72} roughness={0.2} wireframe />
      </mesh>
      <mesh>
        <icosahedronGeometry args={[0.48, 2]} />
        <meshPhysicalMaterial color="#a89aff" emissive="#7060e9" emissiveIntensity={0.9} metalness={0.5} roughness={0.16} />
      </mesh>
      {[1.15, 1.48, 1.82].map((radius, i) => <mesh key={i} rotation={[0.7 + i * 0.6, 0.2 + i * 0.5, 0.3]}>
        <torusGeometry args={[radius, 0.008, 8, 128]} />
        <meshBasicMaterial color={i === 1 ? '#4bd9c7' : '#9584ff'} transparent opacity={0.72} />
      </mesh>)}
      <pointLight color="#8876ff" intensity={2.4} distance={5} />
    </Float>
  </group>
}

function LabScene({ onSelectGate }: { onSelectGate: (gate: Gate) => void }) {
  const [activeId, setActiveId] = useState('CX-03')
  const gates = gateSet
  return <>
    <color attach="background" args={['#070b16']} />
    <fog attach="fog" args={['#070b16', 12, 25]} />
    <ambientLight intensity={0.68} />
    <pointLight position={[2, 5, 6]} intensity={95} color="#7162ff" distance={18} />
    <pointLight position={[-5, -2, 2]} intensity={55} color="#32cdbd" distance={13} />
    <spotLight position={[0, 8, 8]} angle={0.45} penumbra={0.8} intensity={70} color="#a8b7ff" />
    <Stars radius={32} depth={22} count={700} factor={2.4} saturation={0.3} fade speed={0.35} />
    <ParticleField count={520} />
    <Grid position={[0, -3.25, 0]} args={[24, 18]} cellSize={0.55} cellThickness={0.45} cellColor="#26385b" sectionSize={2.75} sectionThickness={0.8} sectionColor="#51448e" fadeDistance={18} fadeStrength={1.5} infiniteGrid />
    <CircuitRails />
    <EntanglementLinks />
    <Core />
    <BlochSphere />
    {gates.map(gate => <GateBlock key={gate.id} gate={gate} active={activeId === gate.id} onSelect={(item) => { setActiveId(item.id); onSelectGate(item) }} />)}
    <OrbitControls makeDefault enableDamping dampingFactor={0.075} minDistance={8} maxDistance={21} maxPolarAngle={Math.PI * 0.84} target={[0.4, 0, 0]} />
  </>
}

function HeroScene() {
  const rings = useRef<THREE.Group>(null!)
  useFrame((state, delta) => { if (rings.current) { rings.current.rotation.y += delta * 0.09; rings.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.18) * 0.13 } })
  return <>
    <color attach="background" args={['#0b1020']} />
    <ambientLight intensity={0.8} />
    <pointLight position={[2, 2, 4]} intensity={35} color="#8b79ff" distance={12} />
    <pointLight position={[-3, -1, 2]} intensity={20} color="#39d8c6" distance={9} />
    <Stars radius={24} depth={18} count={380} factor={2.5} saturation={0.45} fade speed={0.25} />
    <ParticleField count={260} />
    <group ref={rings}>
      <Core compact />
      {[1.2, 1.55, 1.9].map((r, i) => <mesh key={i} rotation={[0.5 + i * 0.7, 0.3 + i * 0.4, 0.25]}>
        <torusGeometry args={[r, 0.012, 8, 128]} />
        <meshBasicMaterial color={i === 1 ? '#56dccc' : '#9b8aff'} transparent opacity={0.78} />
      </mesh>)}
    </group>
  </>
}

export default function QuantumScene({ mode = 'hero', onSelectGate }: QuantumSceneProps) {
  return <Canvas
    dpr={[1, 1.5]}
    camera={{ position: mode === 'lab' ? [10.5, 7.2, 13.5] : [0, 0, 6.2], fov: mode === 'lab' ? 42 : 38, near: 0.1, far: 80 }}
    gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
    performance={{ min: 0.55 }}
    fallback={<div className="qf-webgl-fallback">WebGL is unavailable. The circuit specification remains available in the panel.</div>}
  >
    {mode === 'lab' ? <LabScene onSelectGate={onSelectGate ?? (() => undefined)} /> : <HeroScene />}
  </Canvas>
}
