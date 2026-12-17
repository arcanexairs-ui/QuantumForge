import { Canvas } from '@react-three/fiber'
import { Float, OrbitControls, Stars } from '@react-three/drei'
import { useMemo } from 'react'
import * as THREE from 'three'
export default function DataFoundryScene({seed=2026}:{seed?:number}){
 const points=useMemo(()=>{let state=seed>>>0;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};return Array.from({length:120},()=>{const theta=random()*Math.PI*2;const phi=Math.acos(2*random()-1);const radius=.35+Math.pow(random(),.62)*2.05;return new THREE.Vector3(radius*Math.sin(phi)*Math.cos(theta),radius*Math.cos(phi),radius*Math.sin(phi)*Math.sin(theta))})},[seed])
 return <div className="qf-foundry-scene"><Canvas camera={{position:[0,0,7],fov:48}}><color attach="background" args={['#080d1b']}/><ambientLight intensity={.6}/><pointLight position={[2,3,4]} intensity={20} color="#9b8cff"/><Stars radius={22} depth={12} count={700} factor={2} fade/><Float speed={1} rotationIntensity={.22}><group rotation={[.2,.2,0]}>{points.map((p,i)=><mesh key={i} position={p}><icosahedronGeometry args={[i%7===0?.055:.025,1]}/><meshStandardMaterial color={i%4===0?'#55dbc7':'#a99aff'} emissive={i%4===0?'#1a897c':'#5143a8'} emissiveIntensity={1.2}/></mesh>)}<mesh><icosahedronGeometry args={[1.15,2]}/><meshBasicMaterial color="#7f73ff" wireframe transparent opacity={.16}/></mesh></group></Float><OrbitControls enablePan={false} autoRotate autoRotateSpeed={.45}/></Canvas><div className="qf-foundry-overlay"><b>STOCHASTIC DATA FIELD</b><span>SEED / {seed} · LOCAL GENERATION</span></div></div>
}
