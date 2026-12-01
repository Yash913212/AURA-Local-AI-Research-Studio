import {Component, useCallback, useEffect, useMemo, useRef, useState} from 'react'
import type {ReactNode, RefObject} from 'react'
import {Canvas, useFrame, useThree} from '@react-three/fiber'
import * as THREE from 'three'
import {useAura} from '../aura'
import type {Model} from '../types'
import {atmosphereFragment,atmosphereVertex,gateFragment,gateVertex,makeParticles,makeStrands,makeSurface,particleFragment,particleVertex,strandFragment,strandVertex,surfaceFragment,surfaceVertex} from './plasma'
import {measurementGeometry,modelColors,modelGeometry,modelPosition,orbitalGeometry,tracerFragment,tracerGeometry,tracerVertex} from './worldGeometry'
import {UniverseFallback} from './UniverseFallback'
import './experience-canvas.css'
import {Architecture} from './Architecture'

export type UniverseState={progress:number; boot:number; pointerX:number; pointerY:number; selected:string; hovered:string; menu:boolean; paused:boolean; active:boolean}
type Measurement={model:string;speed:number}
type Props={state:RefObject<UniverseState>;models:Model[];measurements?:Measurement[];onModel:(name:string)=>void;onHover:(name:string|null)=>void;onReady:(webgl:boolean)=>void}
type Tier='cinematic'|'balanced'|'performance'
const clamp=THREE.MathUtils.clamp
const mix=THREE.MathUtils.lerp
const ease=(x:number)=>{const s=clamp(x,0,1);return s*s*(3-2*s)}
const visibility=(p:number,center:number)=>1-ease((Math.abs(p-center)-.24)/.66)
const configs={
  cinematic:{long:200,lat:92,strands:134,steps:105,particles:6200,fps:60,dpr:1.55},
  balanced:{long:152,lat:68,strands:94,steps:78,particles:3200,fps:40,dpr:1.24},
  performance:{long:92,lat:36,strands:37,steps:52,particles:750,fps:24,dpr:.88}
}
const emptyMeasurements:Measurement[]=[]
const offRaycast=()=>{}

// Demand-driven R3F rendering. Quiet/paused scenes redraw only after a change
// to the composition. Hidden documents have no pending animation callback.
function Governor({state,quiet,tier,host}:{state:Props['state'];quiet:boolean;tier:Tier;host:RefObject<HTMLDivElement|null>}){
  const advance=useThree(s=>s.advance), size=useThree(s=>s.size)
  useEffect(()=>{
    let id=0,timer=0,previous=-1000,fingerprint='',frames=0,windowStart=0
    const step=(now:number)=>{
      if(document.hidden)return
      const s=state.current
      if(!s.active){timer=window.setTimeout(()=>{id=requestAnimationFrame(step)},160);return}
      const still=quiet||s.paused
      const next=[s.progress,s.boot,s.menu,s.selected,s.hovered,s.paused,still?0:s.pointerX,still?0:s.pointerY].join('|')
      const changed=next!==fingerprint
      if(now-previous>=1000/configs[tier].fps-1 && ((!quiet&&!s.paused)||changed)){
        advance(now/1000)
        frames++
        if(now-windowStart>1000){
          if(host.current)host.current.dataset.sceneFps=String(Math.round(frames*1000/(now-windowStart)))
          windowStart=now;frames=0
        }
        fingerprint=next;previous=now
      }
      if((quiet||s.paused)&&!changed)timer=window.setTimeout(()=>{id=requestAnimationFrame(step)},65)
      else id=requestAnimationFrame(step)
    }
    const wake=()=>{cancelAnimationFrame(id);clearTimeout(timer);fingerprint='';if(!document.hidden)id=requestAnimationFrame(step)}
    wake();document.addEventListener('visibilitychange',wake)
    return()=>{cancelAnimationFrame(id);clearTimeout(timer);document.removeEventListener('visibilitychange',wake)}
  },[advance,state,quiet,tier,size.width,size.height,host])
  return null
}

function createUniforms(){
  return {uTime:{value:0},uBoot:{value:1},uShield:{value:0},uEnergy:{value:0},uPointer:{value:new THREE.Vector2()},uSize:{value:1},uCenter:{value:new THREE.Vector2(.68,.50)},uAspect:{value:1},uMenu:{value:0},uScene:{value:0}}
}
function Shader({uniforms,vertex,fragment,kind}:{uniforms:ReturnType<typeof createUniforms>;vertex:string;fragment:string;kind:'sky'|'skin'|'light'}){
  // Keep a single live uniform table across the four materials. The R3F JSX
  // uniform prop copies values, which disconnects a caller-owned scalar clock.
  const material=useMemo(()=>new THREE.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    transparent:kind!=='sky',side:THREE.DoubleSide,depthTest:kind!=='sky',depthWrite:kind==='skin',
    blending:kind==='light'?THREE.AdditiveBlending:THREE.NormalBlending,toneMapped:false}),[uniforms,vertex,fragment,kind])
  useEffect(()=>()=>material.dispose(),[material])
  return <primitive object={material} attach="material"/>
}

function ModelObject({index,model,itemRef,onModel,onHover,time,state}:{index:number;model:Model;itemRef:(g:THREE.Group|null)=>void;onModel:Props['onModel'];onHover:Props['onHover'];time:RefObject<number>;state:Props['state']}){
  const geometry=useMemo(()=>modelGeometry(index),[index])
  const edges=useMemo(()=>new THREE.EdgesGeometry(geometry,10),[geometry])
  const tracers=useMemo(()=>tracerGeometry(index),[index])
  useEffect(()=>()=>{geometry.dispose();edges.dispose();tracers.dispose()},[geometry,edges,tracers])
  const color=modelColors[index%modelColors.length]
  const tracer=useRef<THREE.ShaderMaterial>(null)
  const params=useMemo(()=>({uColor:{value:new THREE.Color(color)},uTime:{value:0},uFocus:{value:0}}),[color])
  useFrame(()=>{
    if(!tracer.current||Math.abs(state.current.progress-2)>.9)return
    const u=tracer.current.uniforms
    u.uTime.value=time.current
    u.uFocus.value=mix(u.uFocus.value,(state.current.hovered||state.current.selected)===model.name?1:0,.21)
  })
  return <group ref={itemRef} onPointerOver={e=>{e.stopPropagation();if(e.object.visible)onHover(model.name)}} onPointerOut={()=>onHover(null)}
    onClick={e=>{if(e.delta<6){e.stopPropagation();onModel(model.name)}}}>
    <mesh geometry={geometry}><meshStandardMaterial color={color} metalness={.52} roughness={.28} emissive={color} emissiveIntensity={.13} flatShading/></mesh>
    <lineSegments geometry={edges} raycast={offRaycast}><lineBasicMaterial color={color} transparent opacity={.68}/></lineSegments>
    <points geometry={tracers} raycast={offRaycast}><shaderMaterial ref={tracer} uniforms={params} vertexShader={tracerVertex} fragmentShader={tracerFragment} transparent depthWrite={false} blending={THREE.AdditiveBlending}/></points>
  </group>
}

type WorldProps=Props&{tier:Tier;quiet:boolean;busy:boolean;host:RefObject<HTMLDivElement|null>;anchors:RefObject<Map<string,HTMLButtonElement>>;metricAnchors:RefObject<Map<string,HTMLSpanElement>>;orbit:RefObject<number>;fail:()=>void}
function World({models,state,measurements=emptyMeasurements,tier,quiet,busy,host,onReady,fail,onModel,onHover,anchors,metricAnchors,orbit}:WorldProps){
  const {gl,camera,size}=useThree()
  const actor=useRef<THREE.Group>(null),core=useRef<THREE.Group>(null),rings=useRef<THREE.Group>(null),data=useRef<THREE.Group>(null),gateway=useRef<THREE.Group>(null),constellation=useRef<THREE.Group>(null)
  const time=useRef(0),prev=useRef(0),view=useRef(new THREE.Vector2()),smoothedOrbit=useRef(0),focusAim=useRef(new THREE.Vector3())
  const objects=useRef(new Map<string,THREE.Group>()), bars=useRef(new Map<string,THREE.Mesh>())
  const scratch=useMemo(()=>new THREE.Vector3(),[]), pointerPlane=useMemo(()=>new THREE.Vector3(),[])
  const uniforms=useMemo(createUniforms,[]), quality=configs[tier]
  const geometry=useMemo(()=>({
    surface:makeSurface(quality.long,quality.lat), strands:makeStrands(quality.strands,quality.steps),
    particles:makeParticles(quality.particles),orbits:orbitalGeometry(),field:measurementGeometry()
  }),[quality])
  useEffect(()=>()=>{Object.values(geometry).forEach(g=>g.dispose())},[geometry])
  const ready=useRef(onReady);ready.current=onReady
  useEffect(()=>{
    const canvas=gl.domElement
    const loss=(e:Event)=>{e.preventDefault();fail()}
    canvas.addEventListener('webglcontextlost',loss)
    return()=>canvas.removeEventListener('webglcontextlost',loss)
  },[gl,fail])
  const shown=useRef(false)
  const modelLocations=useMemo(()=>models.map((_,i)=>modelPosition(i,models.length)),[models])
  const records=useMemo(()=>measurements.filter(d=>Number.isFinite(d.speed)&&d.speed>=0),[measurements])
  const maxSpeed=Math.max(.001,...records.map(r=>r.speed))
  const placeLabel=(element:HTMLElement|undefined,p:THREE.Vector3,visible:boolean)=>{
    if(!element)return
    element.hidden=!visible
    if(visible){
      if(element.dataset.pointed==='true'||document.activeElement===element)return
      p.project(camera)
      element.style.transform='translate('+((p.x+1)*.5*size.width).toFixed(1)+'px,'+((1-p.y)*.5*size.height).toFixed(1)+'px) translate(-50%,0)'
    }
  }
  useFrame(()=>{
    if(!actor.current||!core.current||!rings.current||!constellation.current||!data.current||!gateway.current)return
    const s=state.current,now=performance.now()
    const dt=Math.min(.09,Math.max(0,(now-(prev.current||now))/1000));prev.current=now
    if(!quiet&&!s.paused)time.current+=dt
    const t=time.current,p=clamp(s.progress,0,4),b=clamp(s.boot,0,1),mobile=size.width<760
    const damping=quiet||s.paused?1:1-Math.exp(-dt*6.2)
    view.current.x=mix(view.current.x,quiet?0:s.pointerX,damping);view.current.y=mix(view.current.y,quiet?0:s.pointerY,damping)
    smoothedOrbit.current=mix(smoothedOrbit.current,quiet?0:orbit.current,damping)
    const vp=view.current,cam=camera as THREE.PerspectiveCamera
    const focus=s.hovered||s.selected
    const focusIndex=models.findIndex(m=>m.name===focus)
    const modelScene=visibility(p,2),target=focusIndex>=0?modelLocations[focusIndex]:null
    const weight=modelScene*(target?(s.hovered?.65:1):0)
    const aimed=focusAim.current
    aimed.x=mix(aimed.x,(target?.x??0)*.16*weight,damping)
    aimed.y=mix(aimed.y,(target?.y??0)*.14*weight,damping)
    aimed.z=mix(aimed.z,weight*.42,damping)
    const z=6.2+(1-ease((b-.64)/.36))*2.3-.34*Math.sin(p*Math.PI/2)-.46*visibility(p,4)-aimed.z
    cam.position.set(vp.x*.13+(s.menu?.23:0)+aimed.x*.4,-vp.y*.095+aimed.y*.3,z)
    cam.lookAt(aimed.x,aimed.y,0);cam.updateMatrixWorld()
    if(host.current){host.current.dataset.camera=[cam.position.x,cam.position.y,z,aimed.x,aimed.y].map(n=>n.toFixed(3)).join(',');host.current.dataset.particles=String(geometry.particles.instanceCount);host.current.dataset.dpr=gl.getPixelRatio().toFixed(2)}
    const height=2*Math.tan(THREE.MathUtils.degToRad(cam.fov/2))*6.2,width=height*size.width/size.height
    const cx=mix(.5,mobile?.53:.693,ease((b-.64)/.36)), cy=mix(.5,mobile?.64:.514,ease((b-.68)/.32))
    const sizeWorld=mobile?Math.min(width*.246,height*.159):Math.min(height*.172,width*.142)
    actor.current.position.set((cx-.5)*width,(cy-.5)*height,0)
    actor.current.scale.setScalar(sizeWorld*(.58+.42*ease((b-.23)/.72)))
    actor.current.rotation.set(-vp.y*.035,vp.x*.08+smoothedOrbit.current,0)
    actor.current.updateWorldMatrix(true,false)
    uniforms.uTime.value=t;uniforms.uBoot.value=b;uniforms.uShield.value=ease((p-.20)/.67)
    uniforms.uEnergy.value=busy?1:0;uniforms.uScene.value=p;uniforms.uAspect.value=size.width/size.height
    uniforms.uCenter.value.set(cx,cy);uniforms.uMenu.value=mix(uniforms.uMenu.value,s.menu?1:0,damping)
    pointerPlane.set(vp.x*width*.5,-vp.y*height*.5,0).sub(actor.current.position).divideScalar(sizeWorld)
    uniforms.uPointer.value.set(clamp(pointerPlane.x,-3,3),clamp(pointerPlane.y,-3,3))
    uniforms.uSize.value=mobile?1.4:1
    const coreScale=1-ease((p-1.24)/.67)
    core.current.visible=false
    core.current.scale.setScalar(Math.max(.0001,coreScale))
    core.current.rotation.set(.15+.12*Math.sin(t*.14)+.32*uniforms.uShield.value,-.33+.12*Math.sin(t*.11)+.24*p,-.36+.06*Math.sin(t*.16)+.34*p)
    rings.current.visible=core.current.visible&&b>.58
    rings.current.rotation.set(.08*Math.sin(t*.12),.12*Math.cos(t*.11),-.18+.10*Math.sin(t*.15))
    const modelScale=visibility(p,2)
    constellation.current.visible=modelScale>.001
    constellation.current.scale.setScalar(Math.max(.0001,modelScale));constellation.current.updateWorldMatrix(true,false)
    models.forEach((model,i)=>{
      const obj=objects.current.get(model.name)
      if(!obj)return
      obj.position.copy(modelLocations[i]);obj.position.y+=.075*Math.sin(t*(.35+i*.026)+i*1.7)
      const selected=focus===model.name
      obj.position.z+=selected?.28:0
      obj.rotation.set(.33+t*.07*(i%2?1:-1),t*(.14+.022*i)+i,.17*Math.sin(t*.28+i))
      const scale=selected?1.22:1
      obj.scale.setScalar(mix(obj.scale.x,scale,damping))
      scratch.copy(obj.position);scratch.y-=.47
      constellation.current!.localToWorld(scratch)
      placeLabel(anchors.current.get(model.name),scratch,Math.abs(p-2)<.45&&!s.menu)
    })
    const dataScale=visibility(p,3)
    data.current.visible=false;data.current.scale.setScalar(Math.max(.0001,dataScale))
    data.current.rotation.set(.13,-.28+.065*Math.sin(t*.12),-.04)
    data.current.updateWorldMatrix(true,false)
    records.forEach((record)=>{
      const bar=bars.current.get(record.model)
      if(!bar)return
      scratch.copy(bar.position);scratch.y+=bar.scale.y*.5+.28
      data.current!.localToWorld(scratch)
      placeLabel(metricAnchors.current.get(record.model),scratch,Math.abs(p-3)<.38&&!s.menu)
    })
    const gateScale=ease((p-3.17)/.74)
    gateway.current.visible=false;gateway.current.scale.setScalar(Math.max(.0001,gateScale))
    gateway.current.rotation.set(.05+.04*Math.sin(t*.11),-.35+.095*Math.cos(t*.2),-.075)
    if(!shown.current){shown.current=true;ready.current(true)}
  })
  return <>
    <Governor state={state} quiet={quiet} tier={tier} host={host}/>
    <Architecture state={state} quiet={quiet}/>
    <ambientLight intensity={1.1}/><directionalLight position={[-3,4,5]} intensity={2.6} color="#d5f8ff"/><directionalLight position={[4,0,2]} intensity={1.6} color="#ff957c"/>
    <group ref={actor}>
      <group ref={core}>
        <mesh geometry={geometry.surface} raycast={offRaycast} renderOrder={1}><Shader uniforms={uniforms} vertex={surfaceVertex} fragment={surfaceFragment} kind="skin"/></mesh>
        <lineSegments geometry={geometry.strands} raycast={offRaycast} renderOrder={2}><Shader uniforms={uniforms} vertex={strandVertex} fragment={strandFragment} kind="light"/></lineSegments>
        <mesh geometry={geometry.particles} raycast={offRaycast} renderOrder={3}><Shader uniforms={uniforms} vertex={particleVertex} fragment={particleFragment} kind="light"/></mesh>
        <group ref={rings}><lineSegments geometry={geometry.orbits} raycast={offRaycast}><lineBasicMaterial color="#70b4bd" transparent opacity={.16}/></lineSegments></group>
      </group>
      <group ref={constellation}>
        {models.map((m,i)=><ModelObject key={m.name} model={m} index={i} time={time} state={state} onModel={name=>{if(Math.abs(state.current.progress-2)<.52&&!state.current.menu)onModel(name)}} onHover={name=>{if(Math.abs(state.current.progress-2)<.52)onHover(name)}} itemRef={g=>{if(g)objects.current.set(m.name,g);else objects.current.delete(m.name)}}/>)}
      </group>
      <group ref={data}>
        <lineSegments geometry={geometry.field} raycast={offRaycast}><lineBasicMaterial color="#6495a7" transparent opacity={.59}/></lineSegments>
        {records.map((r,i)=>{
          const height=Math.max(.012,1.84*r.speed/maxSpeed),width=Math.min(.30,1.6/records.length)
          return <mesh key={r.model} ref={g=>{if(g)bars.current.set(r.model,g);else bars.current.delete(r.model)}} position={[(i-(records.length-1)/2)*Math.min(.64,2.3/records.length),-.83+height/2,.04*Math.sin(i)]} scale={[width,height,width]}>
            <boxGeometry/><meshStandardMaterial color={modelColors[i%modelColors.length]} emissive={modelColors[i%modelColors.length]} emissiveIntensity={.19} metalness={.54} roughness={.3}/>
          </mesh>
        })}
      </group>
      <group ref={gateway}><mesh position={[0,0,-.3]} scale={[2.74,3.07,1]} raycast={offRaycast}><planeGeometry/><Shader uniforms={uniforms} vertex={gateVertex} fragment={gateFragment} kind="light"/></mesh>{Array.from({length:9},(_,i)=><mesh key={i} position={[0,0,.75-i*.24]} rotation={[0,0,.52+i*.019]} scale={[1.02,1.17,1]}>
        <torusGeometry args={[.97+i*.034,i===0?.026:.011,6,6]}/><meshBasicMaterial color={i===0?'#eef9f5':i%3===0?'#eaa88e':'#70c4cf'} transparent opacity={Math.max(.22,1-i*.08)}/>
      </mesh>)}</group>
    </group>
  </>
}

class WebGLBoundary extends Component<{onFail:()=>void;children:ReactNode},{failed:boolean}>{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  componentDidCatch(){this.props.onFail()}
  render(){return this.state.failed?null:this.props.children}
}

export default function ExperienceCanvas(props:Props){
  const {mode,reduced,phase}=useAura(),busy=['thinking','generating','benchmarking'].includes(phase)
  const [small,setSmall]=useState(()=>matchMedia('(max-width: 760px)').matches)
  const [failed,setFailed]=useState(false)
  const tier:Tier=busy||reduced||small?'performance':mode
  const host=useRef<HTMLDivElement>(null), anchors=useRef(new Map<string,HTMLButtonElement>()),metricAnchors=useRef(new Map<string,HTMLSpanElement>()),orbit=useRef(0)
  const drag=useRef<{x:number;value:number}|null>(null)
  const ready=useRef(props.onReady);ready.current=props.onReady
  const fail=useCallback(()=>{setFailed(true);ready.current(false)},[])
  useEffect(()=>{
    const query=matchMedia('(max-width: 760px)')
    const update=()=>setSmall(query.matches)
    query.addEventListener('change',update)
    return()=>query.removeEventListener('change',update)
  },[])
  return <div ref={host} className="experience-renderer" data-engine={failed?'fallback':'webgl'} data-scene-quality={tier}
    onPointerDown={e=>{if(e.target instanceof HTMLCanvasElement&&e.button===0){drag.current={x:e.clientX,value:orbit.current};e.target.setPointerCapture(e.pointerId)}}}
    onPointerMove={e=>{if(drag.current)orbit.current=clamp(drag.current.value+(e.clientX-drag.current.x)*.004,-.95,.95)}}
    onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
    {failed?<UniverseFallback {...props}/>:<WebGLBoundary onFail={fail}>
      <Canvas frameloop="never" camera={{fov:38,position:[0,0,6.2],near:.1,far:60}} dpr={Math.min(window.devicePixelRatio||1,configs[tier].dpr)}
        gl={{alpha:false,antialias:true,powerPreference:'low-power'}}>
        <World {...props} tier={tier} quiet={reduced} busy={busy} host={host} anchors={anchors} metricAnchors={metricAnchors} orbit={orbit} fail={fail}/>
      </Canvas>
    </WebGLBoundary>}
    {!failed&&<div className="world-projections">
      {props.models.map((m,i)=><button key={m.name} type="button" className="world-model-label" title={m.name} hidden ref={el=>{if(el)anchors.current.set(m.name,el);else anchors.current.delete(m.name)}} style={{borderColor:modelColors[i%modelColors.length]}}
        onFocus={()=>props.onHover(m.name)} onBlur={()=>props.onHover(null)} onPointerEnter={e=>{e.currentTarget.dataset.pointed='true';props.onHover(m.name)}} onPointerLeave={e=>{delete e.currentTarget.dataset.pointed;props.onHover(null)}} onClick={()=>props.onModel(m.name)}>
        {m.name}
      </button>)}
      {props.measurements?.map(m=><span key={m.model} className="world-metric-label" title={m.model} hidden ref={el=>{if(el)metricAnchors.current.set(m.model,el);else metricAnchors.current.delete(m.model)}}><span>{m.model}</span>{m.speed.toFixed(1)} t/s</span>)}
    </div>}
  </div>
}

