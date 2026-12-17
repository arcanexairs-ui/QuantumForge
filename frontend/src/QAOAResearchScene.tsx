import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { Float, Line, OrbitControls, Stars } from '@react-three/drei'
type Props={angles:number[];depth:number;mixer:string;feasible:number}
function OrbitLayer({index,angle,beta}:{index:number;angle:number;beta:number}){
 const radius=1.15+index*.38
 const points=useMemo(()=>Array.from({length:65},(_,i)=>{const t=i/64*Math.PI*2;return [Math.cos(t)*radius,Math.sin(t)*radius,Math.sin(t*2+angle)*.12] as [number,number,number]}),[radius,angle])
 return <group rotation={[index*.22,angle*.12,0]}><Line points={points} color={index%2?'#5bd8c5':'#a99aff'} lineWidth={1.4} transparent opacity={.7}/><Float speed={.7+index*.12} floatIntensity={.18}><mesh position={[Math.cos(angle)*radius,Math.sin(angle)*radius,Math.sin(beta)*.5]}><icosahedronGeometry args={[.13+index*.025,2]}/><meshStandardMaterial color={index%2?'#5bd8c5':'#a99aff'} emissive={index%2?'#12685f':'#4b3c9b'} emissiveIntensity={1.2} metalness={.55} roughness={.2}/></mesh></Float></group>
}
export default function QAOAResearchScene({angles,depth,mixer,feasible}:{angles:number[];depth:number;mixer:string;feasible:number}){
 return <div className="qf-research-scene"><Canvas camera={{position:[0,0,5.8],fov:45}}><color attach="background" args={['#080e1b']}/><ambientLight intensity={.55}/><pointLight position={[3,2,4]} intensity={22} color="#a99aff"/><pointLight position={[-3,-2,2]} intensity={12} color="#45d9c6"/><Stars radius={22} depth={12} count={650} factor={2}/><group><mesh rotation={[Math.PI/2,0,0]}><torusGeometry args={[.72,.008,8,80]}/><meshBasicMaterial color="#7180aa" transparent opacity={.35}/></mesh>{Array.from({length:depth},(_,i)=><OrbitLayer key={i} index={i} angle={angles[i]??(i+1)*.6} beta={angles[depth+i]??.35}/>)}</group><OrbitControls enablePan={false} autoRotate autoRotateSpeed={.28}/></Canvas><div className="qf-foundry-overlay"><b>VARIATIONAL PARAMETER SPACE</b><span>{depth} LAYERS · {mixer.toUpperCase()} MIXER · {Math.round(feasible*100)}% FEASIBLE MASS</span></div></div>
}
