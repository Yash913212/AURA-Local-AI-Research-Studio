import {useEffect,useMemo} from 'react'
import type {RefObject} from 'react'
import {useFrame,useThree} from '@react-three/fiber'
import * as THREE from 'three'
import {rooms,roomImage} from '../rooms'
import type {UniverseState} from './ExperienceCanvas'
import {atmosphereVertex} from './plasma'

// Project each photograph back onto a shallow architectural volume. A moving
// eye intersects the floor, ceiling, walls and end wall at different depths.
const fragment = /* glsl */ `
varying vec2 vUV;
uniform sampler2D uNearRoom, uFarRoom;
uniform float uAspect, uProgress, uBlend, uTime;
uniform vec2 uLook;
vec2 projectRoom(float travel) {
  const float aspect = 1672. / 941.;
  vec2 cover = vec2(min(1., uAspect / aspect), min(1., aspect / uAspect));
  vec2 uv = (vUV - .5) * cover + vec2(mix(.68,.5,cover.x), .5);
  vec2 center = vec2(.69,.48);
  vec2 ray = (uv - center) * vec2(aspect,1.);
  vec3 eye = vec3(uLook.x * .022 + sin(uTime*.19)*.012, uLook.y*.012, .22 + travel*.78);
  vec2 bounds = mix(vec2(-1.1,-.50),vec2(.62,.65),step(vec2(0.),ray));
  vec2 side = (bounds-eye.xy)/(sign(ray)*max(abs(ray),vec2(.00001)) + vec2(.000001));
  float distance = min(4.5-eye.z,min(side.x,side.y));
  vec2 source = (eye.xy + ray*distance)/(eye.z + distance);
  return clamp(center + source/vec2(aspect,1.),0.,1.);
}
void main() {
  float move = fract(uProgress);
  vec3 a = texture2D(uNearRoom,projectRoom(move)).rgb;
  vec3 b = texture2D(uFarRoom,projectRoom(move-1.)).rgb;
  gl_FragColor = vec4(mix(a,b,uBlend),1.);
}`

export function Architecture({state,quiet}:{state:RefObject<UniverseState>;quiet:boolean}){
  const {size,advance}=useThree()
  const textures=useMemo(()=>rooms.map(()=>new THREE.Texture()),[])
  const uniforms=useMemo(()=>({
    uNearRoom:{value:textures[0]},uFarRoom:{value:textures[1]},uAspect:{value:1},
    uProgress:{value:0},uBlend:{value:0},uTime:{value:0},uLook:{value:new THREE.Vector2()},
  }),[textures])
  const material=useMemo(()=>new THREE.ShaderMaterial({
    uniforms,vertexShader:atmosphereVertex,fragmentShader:fragment,
    depthTest:false,depthWrite:false,toneMapped:false,
  }),[uniforms])
  useEffect(()=>()=>material.dispose(),[material])
  useEffect(()=>{
    let mounted=true
    const loader=new THREE.ImageLoader()
    rooms.forEach((room,i)=>loader.load(roomImage(room.id),image=>{
      if(!mounted)return
      textures[i].image=image
      textures[i].needsUpdate=true
      // A paused or reduced-motion renderer must paint newly loaded textures.
      if(state.current.active&&!document.hidden)advance(performance.now()/1000)
    }))
    return ()=>{mounted=false;textures.forEach(t=>t.dispose())}
  },[textures,advance,state])
  useFrame((_,dt)=>{
    const s=state.current
    const p=THREE.MathUtils.clamp(s.progress,0,4), i=Math.floor(p)
    if(!quiet&&!s.paused)uniforms.uTime.value+=Math.min(dt,.1)
    uniforms.uAspect.value=size.width/size.height
    uniforms.uNearRoom.value=textures[i]
    uniforms.uFarRoom.value=textures[Math.min(4,i+1)]
    uniforms.uProgress.value=p
    uniforms.uBlend.value=THREE.MathUtils.smoothstep(p-i,.38,.72)
    if(!s.paused){
      const blend=quiet?1:1-Math.exp(-Math.min(dt,.1)*9)
      uniforms.uLook.value.x=THREE.MathUtils.lerp(uniforms.uLook.value.x,quiet?0:s.pointerX*.5,blend)
      uniforms.uLook.value.y=THREE.MathUtils.lerp(uniforms.uLook.value.y,quiet?0:-s.pointerY*.5,blend)
    }
  })
  return <mesh frustumCulled={false} renderOrder={-50} raycast={()=>{}}>
    <planeGeometry args={[2,2]}/>
    <primitive object={material} attach="material"/>
  </mesh>
}
