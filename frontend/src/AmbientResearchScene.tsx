import { Canvas } from '@react-three/fiber'
import { Float, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'
const nodes=Array.from({length:28},(_,i)=>({p:new THREE.Vector3(Math.cos(i*2.399)*((i%5)*.18+.5),Math.sin(i*2.399)*((i%5)*.18+.5),((i%7)-3)*.12),c:i%4===0?'#55d8c4':'#a99aff'}))
export default function AmbientResearchScene({label='RESEARCH SPACE'}:{label?:string}){
 return <div className="qf-ambient-scene"><Canvas camera={{position:[0,0,5.7],fov:42}}><color attach="background" args={['#090e1b']}/><ambientLight intensity={.6}/><pointLight position={[2,2,3]} intensity={14} color="#8f80ff"/><Stars radius={15} depth={8} count={240} factor={1.5}/><Float speed={1.2} rotationIntensity={.25}><group>{nodes.map((n,i)=><mesh key={i} position={n.p}><octahedronGeometry args={[.055,0]}/><meshStandardMaterial color={n.c} emissive={n.c} emissiveIntensity={.7}/></mesh>)}{nodes.filter((_,i)=>i%2===0).map((n,i)=><mesh key={'l'+i} position={n.p}><sphereGeometry args={[.012,5,5]}/><meshBasicMaterial color="#8b82df"/></mesh>)}<mesh><icosahedronGeometry args={[1.15,1]}/><meshBasicMaterial color="#8e80ff" wireframe transparent opacity={.12}/></mesh></group></Float><OrbitControls enablePan={false} autoRotate autoRotateSpeed={.3}/></Canvas><span>{label} · DRAG TO ORBIT</span></div>
}
