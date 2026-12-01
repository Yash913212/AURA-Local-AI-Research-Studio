import * as THREE from 'three'

/** A closed parametric surface; the same deformation drives the skin and its particles. */
const shape = /* glsl */`
  uniform float uTime;
  uniform float uEnergy;
  const float TAU = 6.28318530718;
  vec3 torus(float u, float v, float lift) {
    float t = uTime * .19;
    float twist = v + 2.0*u + .52*sin(3.0*u-t*.48) + .21*sin(5.0*u+t*.33) + .17*t;
    float center = 1.03 + .092*sin(3.0*u-t*.55) + .058*cos(2.0*u+t*.28);
    float section = .324 + .076*sin(3.0*u+t*.42+.4) + .046*cos(5.0*u-t*.33);
    section += .024*sin(2.0*twist+4.0*u-t) + .013*uEnergy*sin(6.0*u+t*2.0);
    float radius = center + (section + lift) * 1.24 * cos(twist);
    float z = (section + lift)*sin(twist) + .18*sin(2.0*u-t*.32+.45) + .09*cos(3.0*u+t*.25);
    return vec3(radius*cos(u), radius*sin(u), z);
  }
`
const shades = /* glsl */`
  uniform vec3 uCyan;
  uniform vec3 uViolet;
  uniform float uWarning;
  vec3 iris(vec3 p, float fold) {
    float mixLevel = smoothstep(-.94, 1.08, p.x*.79 + p.y*.57 + .30*sin(2.3*fold));
    vec3 c = mix(uCyan, uViolet, mixLevel);
    return mix(c, vec3(1.0,.39,.16), uWarning*.78);
  }
`
const surfaceVertex = /* glsl */`
  ${shape}
  varying vec2 vUV;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec3 vView;
  void main(){
    float u=uv.x*TAU, v=uv.y*TAU;
    vec3 p=torus(u,v,0.);
    vec3 a=torus(u+.003,v,0.)-p;
    vec3 b=torus(u,v+.003,0.)-p;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vUV=uv; vPoint=p; vNormal=normalize(normalMatrix*cross(a,b)); vView=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }
`
const surfaceFragment = /* glsl */`
  ${shades}
  uniform float uTime;
  uniform float uEnergy;
  varying vec2 vUV;
  varying vec3 vPoint;
  varying vec3 vNormal;
  varying vec3 vView;
  float strand(float n, float width) {
    float dist=abs(fract(n+.5)-.5);
    float edge=clamp(fwidth(n),.022,.48);
    return 1.-smoothstep(width,width+edge,dist);
  }
  void main(){
    vec3 n=normalize(vNormal);
    if (!gl_FrontFacing) n=-n;
    vec3 eye=normalize(vView);
    float rim=pow(1.-abs(dot(n,eye)),1.8);
    float light=max(dot(n,normalize(vec3(-.70,.75,.92))),0.);
    float glint=pow(max(dot(reflect(-normalize(vec3(-.40,.64,.69)),n),eye),0.),10.);
    float ang=vUV.x*6.2831853;
    vec3 c=iris(vPoint,ang);
    float field=vUV.y + .050*sin(2.*ang+vUV.y*6.283+uTime*.065) + .025*sin(4.*ang-vUV.y*12.566+uTime*.07);
    float fine=strand(field*89.,.057);
    float broad=strand(field*19.,.036);
    float flow=pow(.5+.5*cos(ang*3.-vUV.y*12.566-uTime*.35),4.);
    vec3 shadow=mix(vec3(.014,.026,.065),c*.17,.25+light*.75);
    vec3 glow=c*(.12+light*.44+rim*.58);
    vec3 col=shadow + glow*(fine*.84+broad*.28);
    col+=mix(c,vec3(.92,.97,1.),.64)*(rim*.56+glint*.49+fine*flow*(.12+.12*uEnergy));
    col+=c*light*light*.08;
    gl_FragColor=vec4(col,1.);
  }
`
const particleVertex = /* glsl */`
  ${shape}
  ${shades}
  uniform float uScale;
  uniform float uGather;
  attribute vec3 lane;
  varying vec3 vTint;
  varying float vStrength;
  void main(){
    float u=lane.x+uTime*(.016+.014*lane.z)*(1.+uEnergy);
    vec3 p=torus(u,lane.y,.009+lane.z*lane.z*.07);
    float approach=fract(lane.z*7.-uTime*.26);
    p*=1.+uGather*approach*approach*.34;
    float pulse=.5+.5*sin(u*7.+lane.y*3.-uTime*1.14);
    vTint=mix(iris(p,u),vec3(.88,.96,1.),.36+lane.z*.42);
    vStrength=.32+lane.z*lane.z*.62+pulse*.15;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.66+lane.z*lane.z*1.55)*uScale*5./-mv.z,.74,4.2);
  }
`
const particleFragment = /* glsl */`
  varying vec3 vTint;
  varying float vStrength;
  void main(){
    vec2 xy=gl_PointCoord*2.-1.;
    float r=dot(xy,xy);
    if(r>1.) discard;
    gl_FragColor=vec4(vTint,vStrength*exp(-2.9*r));
  }
`

const energy:Record<string,number> = {idle:.10,thinking:.82,generating:.55,benchmarking:.58,error:.25,completed:.43}

export interface CoreFrame {
  phase:string
  progress:number|null
  model:string
  cinematic:boolean
  dpr:number
}

function spiralParticles(count:number) {
  const lanes=new Float32Array(count*3)
  const positions=new Float32Array(count*3)
  const fraction=(value:number)=>value-Math.floor(value)
  for(let i=0;i<count;i++){
    lanes[i*3]=fraction(i*.61803398875)*Math.PI*2
    lanes[i*3+1]=fraction(i*.754877666)*Math.PI*2
    lanes[i*3+2]=fraction(Math.sin(i*74.439+3.8)*10948.77)
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3))
  geometry.setAttribute('lane',new THREE.BufferAttribute(lanes,3))
  return geometry
}

/** Orbital traces are sparse and stay legible alongside the folded, dense ring. */
function orbit(radius:number,flatten:number,count:number) {
  const points:number[]=[]
  for(let i=0;i<=count;i++){
    const a=i/count*Math.PI*2
    points.push(radius*Math.cos(a),radius*flatten*Math.sin(a),.14*Math.sin(a))
  }
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  return geometry
}

export function createCoreScene(canvas:HTMLCanvasElement, cinematic:boolean, compact:boolean) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,premultipliedAlpha:true,
    powerPreference:'low-power',depth:true,stencil:false,preserveDrawingBuffer:false})
  if(!gl) return null
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:false})
  renderer.setClearColor(0x000000,0)
  const scene=new THREE.Scene()
  const camera=new THREE.PerspectiveCamera(35,1,.1,18)
  camera.position.z=5.75
  const sculpture=new THREE.Group()
  scene.add(sculpture)
  const uniforms={
    uTime:{value:0},uEnergy:{value:.1},uScale:{value:1},uWarning:{value:0},uGather:{value:0},
    uCyan:{value:new THREE.Vector3(.16,.90,.98)},
    uViolet:{value:new THREE.Vector3(.71,.44,1.)}
  }
  const skin=new THREE.Mesh(new THREE.PlaneGeometry(1,1,cinematic?190:146,cinematic?56:42),
    new THREE.ShaderMaterial({uniforms,vertexShader:surfaceVertex,fragmentShader:surfaceFragment,side:THREE.DoubleSide}))
  skin.frustumCulled=false
  sculpture.add(skin)
  const points=new THREE.Points(spiralParticles(compact?1800:cinematic?5000:3200),
    new THREE.ShaderMaterial({uniforms,vertexShader:particleVertex,fragmentShader:particleFragment,
      transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}))
  points.frustumCulled=false
  sculpture.add(points)
  const tracks=new THREE.Group()
  scene.add(tracks)
  const rings=[
    {r:1.83,flat:.48,z:.35,color:0x7ba7db,alpha:.25,x:.46},
    {r:1.93,flat:.50,z:.36,color:0xae9ade,alpha:.17,x:.46},
    {r:1.66,flat:.77,z:-.80,color:0x82a9ed,alpha:.13,x:-.37},
  ]
  const markers:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[]=[]
  rings.forEach((ring,i)=>{
    const group=new THREE.Group()
    group.rotation.set(ring.x,i*.06,ring.z)
    const path=new THREE.Line(orbit(ring.r,ring.flat,160),
      new THREE.LineBasicMaterial({color:ring.color,transparent:true,opacity:ring.alpha,depthWrite:false}))
    group.add(path)
    const marker=new THREE.Mesh(new THREE.SphereGeometry(i===0?.017:.011,8,6),
      new THREE.MeshBasicMaterial({color:i===1?0xc9afff:0xa8f7ff}))
    markers.push(marker)
    group.add(marker)
    tracks.add(group)
  })
  const phaseWave=new THREE.Line(orbit(1.60,.82,128),new THREE.LineBasicMaterial({
    color:0x9af7fb,transparent:true,opacity:0,depthWrite:false}))
  phaseWave.rotation.z=.30
  scene.add(phaseWave)
  let time=0,yaw=0,pitch=0,speed=1,phaseTime=0,lastPhase='',accent='',width=1,height=1
  const palette={
    cyan:new THREE.Vector3(.28,.88,.93),sky:new THREE.Vector3(.32,.70,.96),iris:new THREE.Vector3(.98,.51,.37),
    violet:new THREE.Vector3(.54,.65,.86),mint:new THREE.Vector3(.25,.94,.77),rose:new THREE.Vector3(.98,.39,.43),
  }
  function setSize(w:number,h:number,dpr:number){
    width=w; height=h
    renderer.setPixelRatio(dpr)
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.position.z=5.38*Math.max(1,1.14/camera.aspect)
    camera.updateProjectionMatrix()
    uniforms.uScale.value=dpr*THREE.MathUtils.clamp(h/365,.65,1.45)
  }
  function draw(dt:number,dx:number,dy:number,hover:boolean,state:CoreFrame){
    if(lastPhase!==state.phase){
      lastPhase=state.phase;phaseTime=0
      const occupied=['thinking','generating','benchmarking'].includes(state.phase)
      const count=points.geometry.attributes.position.count
      points.geometry.setDrawRange(0,occupied?Math.ceil(count/3):count)
    }
    phaseTime+=dt
    const intensity=energy[state.phase]??.1
    const target=intensity+(state.phase==='benchmarking'?(state.progress??0)*.22:0)
    const ease=dt===0?1:1-Math.exp(-5.4*dt)
    uniforms.uEnergy.value=THREE.MathUtils.lerp(uniforms.uEnergy.value,target,ease)
    uniforms.uGather.value=THREE.MathUtils.lerp(uniforms.uGather.value,state.phase==='thinking'?1:0,ease)
    const base=state.phase==='thinking'?1.65:state.phase==='generating'?1.28:1
    speed=THREE.MathUtils.lerp(speed,base+target*.45,ease)
    time+=dt*speed
    yaw=THREE.MathUtils.lerp(yaw,dx*.22,ease)
    pitch=THREE.MathUtils.lerp(pitch,-dy*.18,ease)
    const colorKey=state.model+'|'+state.phase
    if(accent!==colorKey){
      const name=state.model.toLowerCase()
      const cool=state.phase==='thinking'?palette.violet:name.includes('qwen')?palette.sky:name.includes('mistral')?palette.mint:palette.cyan
      const warm=state.phase==='thinking'||name.includes('phi')?palette.rose:palette.iris
      uniforms.uCyan.value.copy(cool);uniforms.uViolet.value.copy(warm);accent=colorKey
    }
    uniforms.uWarning.value=state.phase==='error'?.67+.28*Math.cos(phaseTime*6):0
    uniforms.uTime.value=time
    sculpture.rotation.set(-.49+.064*Math.sin(time*.17)+pitch,.32+.095*Math.sin(time*.15)+yaw,-.47+.048*Math.sin(time*.19))
    sculpture.scale.setScalar((compact?.93:1.0)+(hover?.018:0)+.009*Math.sin(time*.73))
    tracks.rotation.z=.018*Math.sin(time*.27)+yaw*.24
    rings.forEach((r,i)=>{
      const a=time*(.085+i*.018)*(1.+uniforms.uEnergy.value*.25)+i*2.6+.7
      markers[i].position.set(r.r*Math.cos(a),r.r*r.flat*Math.sin(a),.14*Math.sin(a))
    })
    const pulse=state.phase==='completed'?Math.min(1,phaseTime/1.4):1
    phaseWave.scale.setScalar(1+pulse*.44)
    phaseWave.material.opacity=(1-pulse)*.69
    if(width>0&&height>0) renderer.render(scene,camera)
  }
  function dispose(){
    scene.traverse(node=>{
      const item=node as THREE.Mesh
      item.geometry?.dispose()
      if(Array.isArray(item.material))item.material.forEach(material=>material.dispose())
      else item.material?.dispose()
    })
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return {draw,setSize,dispose}
}
