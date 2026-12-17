import { useMemo, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Html, Line, OrbitControls, Stars } from '@react-three/drei'
import * as THREE from 'three'

type NodeData={symbol:string;volatility:number;expected_return:number;weight:number;risk_contribution:number;selected:boolean}
type EdgeData={source:string;target:string;correlation:number;covariance:number}
function Network({nodes,edges}:{nodes:NodeData[];edges:EdgeData[]}) {
  const group=useMemo(()=>nodes.map((node,i)=>({node,position:new THREE.Vector3(Math.cos(i/nodes.length*Math.PI*2)*4,Math.sin(i/nodes.length*Math.PI*2)*2.1,Math.sin(i*2.1)*1.1)})),[nodes])
  const positions=useMemo(()=>new Map(group.map(n=>[n.node.symbol,n.position])),[group])
  const [hover,setHover]=useState('')
  const root=useMemo(()=>new THREE.Group(),[])
  useFrame((_,delta)=>{root.rotation.y+=delta*.035})
  return <group ref={root}>
    {edges.map((edge,i)=>{const a=positions.get(edge.source)!;const b=positions.get(edge.target)!;const strength=Math.abs(edge.correlation);return <group key={i}>
      <Line points={[a,b]} color={edge.correlation>=0?'#5bd8c5':'#ed9aaf'} lineWidth={1+strength*2.8} transparent opacity={.16+strength*.62}/>
      <mesh position={a.clone().lerp(b,.5)}><sphereGeometry args={[.035+strength*.045,12,12]}/><meshBasicMaterial color={edge.correlation>=0?'#5bd8c5':'#ed9aaf'} transparent opacity={.65}/></mesh>
    </group>})}
    {group.map(({node,position})=><group key={node.symbol} position={position}>
      <mesh onPointerOver={()=>setHover(node.symbol)} onPointerOut={()=>setHover('')} scale={hover===node.symbol?1.18:1}>
        <icosahedronGeometry args={[.34+node.risk_contribution*.42,2]}/>
        <meshPhysicalMaterial color={node.selected?'#8f80ff':'#45627e'} emissive={node.selected?'#5847bd':'#18354b'} emissiveIntensity={node.selected?.8:.35} metalness={.62} roughness={.22} clearcoat={1}/>
      </mesh>
      <mesh><sphereGeometry args={[.49+node.risk_contribution*.42,20,20]}/><meshBasicMaterial color={node.selected?'#9585ff':'#4e91a8'} wireframe transparent opacity={hover===node.symbol?.35:.13}/></mesh>
      <pointLight color={node.selected?'#8c7bff':'#4ec8bb'} intensity={hover===node.symbol?1.7:.45} distance={2.5}/>
      <Html position={[0,-.65,0]} center distanceFactor={10}><div className={`qf-risk-node-label ${node.selected?'selected':''}`}><b>{node.symbol}</b><small>{(node.risk_contribution*100).toFixed(0)}% RISK</small></div></Html>
    </group>)}
  </group>
}
export default function RiskScene({nodes,edges}:{nodes:NodeData[];edges:EdgeData[]}) {
 return <div className="qf-risk-scene"><Canvas camera={{position:[0,2.5,11],fov:45}} dpr={[1,1.5]} gl={{antialias:true,alpha:false}}><color attach="background" args={['#080e1c']}/><fog attach="fog" args={['#080e1c',10,22]}/><ambientLight intensity={.8}/><pointLight position={[2,5,5]} intensity={40} color="#7568df"/><pointLight position={[-5,-2,2]} intensity={22} color="#40c9bb"/><Stars radius={28} depth={20} count={420} factor={2.2} fade speed={.2}/><gridHelper args={[24,32,'#283858','#18243a']} position={[0,-3.2,0]}/><Network nodes={nodes} edges={edges}/><OrbitControls enableDamping dampingFactor={.08} minDistance={7} maxDistance={18}/></Canvas><div className="qf-risk-scene-hud"><span>ASSET CORRELATION TOPOLOGY</span><b>DRAG TO ORBIT · SCROLL TO ZOOM</b></div><div className="qf-risk-scene-legend"><span><i/> Selected in equal-weight basket</span><span><i/> Positive correlation</span><span><i/> Negative correlation</span></div></div>
}
