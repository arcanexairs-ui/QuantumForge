import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Float, Line, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'

type Point = { strategy_value: number; benchmark_value: number }
function PerformanceGeometry({ data }: { data: Point[] }) {
  const { strategy, benchmark, floor } = useMemo(() => {
    const values = data.flatMap(p => [p.strategy_value, p.benchmark_value])
    const min = Math.min(...values), max = Math.max(...values)
    const range = Math.max(max - min, 1)
    const point = (value: number, index: number) => new THREE.Vector3((index / Math.max(data.length - 1, 1) - .5) * 9, ((value - min) / range - .5) * 3.4, 0)
    return { strategy: data.map((p, i) => point(p.strategy_value, i)), benchmark: data.map((p, i) => point(p.benchmark_value, i)), floor: [new THREE.Vector3(-4.7, -2.15, 0), new THREE.Vector3(4.7, -2.15, 0)] }
  }, [data])
  const marker = strategy[strategy.length - 1] ?? new THREE.Vector3()
  return <>
    <gridHelper args={[10, 20, '#273553', '#18243a']} rotation={[Math.PI / 2, 0, 0]} position={[0, -2.15, 0]} />
    <Line points={floor} color="#34415c" lineWidth={1} />
    {strategy.length > 1 && <Line points={strategy} color="#a99aff" lineWidth={3} />}
    {benchmark.length > 1 && <Line points={benchmark} color="#5bd8c5" lineWidth={2} dashed dashSize={.08} gapSize={.05} />}
    <Float speed={1.4} floatIntensity={.18}><mesh position={marker}><icosahedronGeometry args={[.11, 2]} /><meshStandardMaterial color="#d8d0ff" emissive="#8a78ff" emissiveIntensity={2.2} roughness={.2} metalness={.5} /></mesh></Float>
    <Stars radius={18} depth={12} count={500} factor={2} saturation={.25} fade speed={.25} />
    <ambientLight intensity={.65} /><pointLight position={[2, 4, 5]} intensity={28} color="#9b8cff" />
    <OrbitControls enablePan={false} minDistance={5} maxDistance={13} minPolarAngle={.55} maxPolarAngle={2.4} />
  </>
}
export default function BacktestScene({ data }: { data: Point[] }) {
  return <div className="qf-backtest-scene"><Canvas camera={{ position: [0, 1.5, 8.8], fov: 43 }} dpr={[1, 1.6]}><color attach="background" args={['#080e1c']} /><PerformanceGeometry data={data} /></Canvas><div className="qf-backtest-scene-label"><b>PORTFOLIO TRAJECTORY · 3D</b><span>DRAG TO ORBIT · SCROLL TO ZOOM</span></div><div className="qf-backtest-scene-legend"><span><i/>STRATEGY BASKET</span><span><i/>UNIVERSE BENCHMARK</span></div></div>
}
