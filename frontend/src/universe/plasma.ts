import * as THREE from 'three'

// A closed ribbon bundle. The mesh and its charged particles share exactly the
// same parametric field, so streams cling to the moving folds as they travel.
const field = /* glsl */ `
uniform float uTime, uBoot, uShield, uEnergy;
uniform vec2 uPointer;
const float TAU = 6.28318530718;
vec3 plasma(float u, float v) {
  float t = uTime * .23;
  float s = sin(u), c = cos(u);
  float braid = v + 1.35*sin(2.*u-.3+t*.19) + .4*cos(3.*u+.1*t);
  float pleat = sin(5.*u + 1.4*sin(2.*u-t*.7) + v*2. + t);
  float b = .32 + .23*pow(.5+.5*sin(u*3.-.5),1.6) + .038*pleat;
  float rad = 1.05 + .14*sin(3.*u+.22*t) + .09*sin(2.*u-.4*t) + b*cos(braid);
  vec3 p = vec3(rad*c, rad*s*.94, .54*sin(2.*u-.7+.29*t)+.21*cos(3.*u-t*.13));
  p.z += (.47+.17*cos(2.*u))*sin(braid);
  p.x += .20*sin(2.*u+.4)*sin(braid) + .14*p.y;
  p.y += .10*cos(3.*u-.8)*cos(braid);
  p += .055*vec3(c,s,.6)*sin(6.*u+sin(braid)*3.-t*1.3);
  float d = length(p.xy-uPointer);
  p += normalize(p+vec3(.001)) * .04 * sin(10.*d-1.8*uTime) * exp(-2.6*d);
  float a = u+.07*sin(v);
  float latitude = v*.5-TAU*.25;
  vec3 lattice = vec3(cos(latitude)*cos(a), sin(latitude), cos(latitude)*sin(a));
  lattice /= max(max(abs(lattice.x),abs(lattice.y)),abs(lattice.z))*.57 + .43;
  return mix(p, 1.18*lattice, uShield);
}
`

export const surfaceVertex = field + /* glsl */ `
varying vec3 vWorld;
varying vec2 vField;
void main(){
  vField=uv*TAU;
  vec3 p=plasma(vField.x,vField.y);
  vec4 world=modelMatrix*vec4(p,1.);
  vWorld=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`

export const surfaceFragment = /* glsl */ `
precision highp float;
varying vec3 vWorld;
varying vec2 vField;
uniform float uTime, uBoot, uShield, uEnergy;
uniform vec2 uPointer;
float fiber(float phase){
  float w = fwidth(phase);
  return (1.-smoothstep(.02,.16+min(.19,w*.3),abs(fract(phase)-.5))) * (1.-smoothstep(.32,1.1,w));
}
void main(){
  float u=vField.x,v=vField.y,t=uTime*.23;
  vec3 normal=normalize(cross(dFdx(vWorld),dFdy(vWorld)));
  vec3 eye=normalize(cameraPosition-vWorld);
  float rim=pow(1.-abs(dot(normal,eye)),1.6);
  vec3 light=normalize(vec3(-.4+uPointer.x*.12,.78,.63));
  float incidence=max(.0,dot(normal,light));
  float curl=sin(3.*u+.7*cos(v+u)+t*.24);
  float grain=sin(23.*v+3.*sin(2.*u-t*.28));
  float lanes=v/6.2831853*124.+2.4*sin(3.*u+.8*sin(v)+t*.1)+.76*sin(7.*u+2.*v)+.24*sin(9.*v+u);
  float fine=fiber(lanes), small=fiber(lanes*1.72+1.7*cos(2.*u-v));
  float bundles=.35+.65*pow(.5+.5*sin(5.*v+3.*u+.6*sin(6.*u-t*.3)),.55);
  float facing=.17+.54*incidence+.49*rim;
  float warm=smoothstep(-.10,.75,cos(u-.5)+.36*sin(v+u*2.-t*.17));
  vec3 cold=mix(vec3(.09,.40,.54),vec3(.73,.96,1.),incidence*.77+rim*.21);
  vec3 hot=mix(vec3(.83,.23,.16),vec3(1.,.77,.62),incidence*.62+rim*.30);
  vec3 metal=mix(cold,hot,warm);
  float flash=pow(.5+.5*cos(3.*u-v-.75*uTime),16.)*(.23+uEnergy*.5);
  float stroke=(fine*.86+small*.35)*bundles + .14*pow(.5+.5*grain,6.);
  vec3 color=mix(vec3(.017,.035,.055),vec3(.095,.040,.049),warm);
  color+=metal*(.055+.18*incidence*incidence+.11*rim + stroke*(.30+1.45*facing)+flash*.40);
  color+=vec3(.68,.85,.92)*pow(max(.0,dot(reflect(-light,normal),eye)),17.)*(.18+.45*fine);
  vec2 cell=vec2(u/6.2831853*26.,v/6.2831853*15.);
  vec2 gap=abs(fract(cell)-.5)/max(fwidth(cell),vec2(.001));
  float grid=1.-smoothstep(.3,1.05,min(gap.x,gap.y));
  float diagonal=1.-smoothstep(.15,.85,abs(fract(cell.x+cell.y)-.5)/max(fwidth(cell.x+cell.y),.001));
  vec3 shield=vec3(.012,.048,.069)+vec3(.30,.68,.79)*(.07+.66*grid+.19*diagonal+.52*rim);
  color=mix(color,shield,uShield);
  gl_FragColor=vec4(color,smoothstep(.20,.57,uBoot));
}`

export function makeSurface(longitudes:number,latitudes:number) {
  const geometry=new THREE.PlaneGeometry(1,1,longitudes,latitudes)
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),2.4)
  return geometry
}

export const particleVertex=field + /* glsl */ `
attribute vec4 aSeed;
uniform float uSize;
varying vec2 vDisc;
varying float vHeat,vPower;
void main(){
  float u=aSeed.x*TAU+uTime*(.024+.031*aSeed.w);
  float v=aSeed.y*TAU;
  vec3 p=plasma(u,v);
  float wake=pow(aSeed.z,4.);
  p*=1.015+wake*(.19+.31*aSeed.w);
  p.z+=wake*.17*sin(u*3.+v);
  float shape=smoothstep(.05,.57,uBoot);
  vec3 scatter=vec3(cos(u)*sin(v),sin(u)*sin(v),cos(v))*(3.+5.*aSeed.z);
  p=mix(scatter,p,shape);
  vHeat=smoothstep(-.05,.9,cos(u-.5));
  vPower=(.31+.61*aSeed.w)*(.58+.42*pow(.5+.5*sin(u*5.-uTime-v),3.));
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vDisc=position.xy;
  mv.xy+=position.xy*(.003+.010*pow(aSeed.w,4.))*uSize;
  gl_Position=projectionMatrix*mv;
}`

export const particleFragment=/* glsl */ `
varying vec2 vDisc;
varying float vHeat,vPower;
uniform float uBoot;
void main(){
  float d=dot(vDisc,vDisc);
  if(d>1.)discard;
  vec3 color=mix(vec3(.52,.91,1.),vec3(1.,.63,.41),vHeat);
  gl_FragColor=vec4(color,(1.-d)*vPower*smoothstep(.03,.2,uBoot));
}`

export function rng(seed:number) {
  let s=seed
  return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0; return s/4294967296}
}

export function makeParticles(count:number) {
  const geometry=new THREE.InstancedBufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
  geometry.setIndex([0,1,2,0,2,3])
  const random=rng(87214), seeds=Float32Array.from({length:count*4},random)
  geometry.setAttribute('aSeed',new THREE.InstancedBufferAttribute(seeds,4))
  geometry.instanceCount=count
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),10)
  return geometry
}

export const strandVertex=field+/* glsl */ `
attribute float aStrand;
varying float vStrand,vHeat,vBright;
void main(){
  float u=position.x,v=position.y;
  float loose=position.z;
  vec3 p=plasma(u,v)*(1.003+loose*(.12+.14*sin(u*2.+v+uTime*.08)));
  p.z+=loose*.20*sin(4.*u+v);
  vStrand=aStrand;
  vHeat=smoothstep(-.10,.8,cos(u-.5)+.36*sin(v+u*2.));
  vBright=.45+.55*pow(.5+.5*cos(u*3.-v-uTime*.35),2.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
export const strandFragment=/* glsl */ `
varying float vStrand,vHeat,vBright;
uniform float uBoot,uShield;
void main(){
  vec3 color=mix(vec3(.38,.79,.96),vec3(1.,.52,.36),vHeat);
  gl_FragColor=vec4(color,(.16+.56*vStrand)*vBright*smoothstep(.22,.6,uBoot)*(1.-uShield*.85));
}`

export function makeStrands(count:number,steps:number){
  const random=rng(467),coords:number[]=[],strands:number[]=[]
  for(let i=0;i<count;i++){
    const start=random()*Math.PI*2, v=random()*Math.PI*2, length=.9+random()*4.8
    const loose=i%4===0?random()*.85:.025+random()*.09, bright=random()
    for(let j=0;j<steps;j++){
      for(const k of [j,j+1]){
        const f=k/steps,u=start+length*f
        coords.push(u,v+.13*Math.sin(u*3+v),loose*Math.sin(Math.PI*f))
        strands.push(bright)
      }
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(coords,3))
  g.setAttribute('aStrand',new THREE.Float32BufferAttribute(strands,1))
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),2.6)
  return g
}

export const atmosphereVertex=/* glsl */ `
varying vec2 vUV;
void main(){vUV=uv;gl_Position=vec4(position.xy, .99999,1.);}`

export const gateVertex=`
varying vec2 vUV;
void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
export const gateFragment=`
varying vec2 vUV;
uniform float uTime;
void main(){
  vec2 p=vUV*2.-1.;
  float angle=atan(p.y,p.x),radius=length(p);
  float hex=radius*cos(mod(angle+3.14159/6.,3.14159/3.)-3.14159/6.);
  float depth=exp(-abs(hex-.70)*14.);
  float stream=.5+.5*sin(angle*5.-uTime*.38+3.*sin(radius*7.+angle));
  float echo=pow(.5+.5*cos(hex*45.-uTime*.7),5.);
  float opacity=depth*(.20+.26*stream+.15*echo)+exp(-radius*3.)*.10;
  gl_FragColor=vec4(mix(vec3(.26,.68,.78),vec3(.98,.53,.36),smoothstep(-.4,.8,p.x)),opacity);
}`
export const atmosphereFragment=/* glsl */ `
varying vec2 vUV;
uniform float uTime,uBoot,uScene,uMenu,uAspect;
uniform vec2 uCenter,uPointer;
float hash(vec2 p){return fract(sin(dot(p,vec2(73.17,293.31)))*43758.54);}
// A distant shelf of light and a closer folded surface give the camera
// a foreground reference. Both are shaded in the existing sky pass.
vec3 landscape(vec3 sky,vec2 uv,float t){
  float x=(uv.x-.64)*uAspect;
  float travel=.19*uScene+uPointer.x*.009;
  float crest=.24+.038*sin(x*4.+travel)+.017*sin(x*9.2-travel)
                    +.007*sin(x*26.+travel)+uPointer.y*.003;
  float altitude=uv.y-crest;
  float horizonLight=exp(-abs(altitude)*12.)*exp(-1.7*x*x);
  vec3 light=mix(vec3(.19,.40,.40),vec3(.62,.28,.17),
                 smoothstep(-.29,.62,x+.12*sin(uScene)));
  sky+=light*horizonLight*.65;
  float depth=max(0.,-altitude);
  float field=depth*(38.+53.*depth)+.4*sin(x*7.+depth*8.+t)
             +.32*sin(x*16.-depth*31.-t*.6);
  float contour=1.-smoothstep(.012,.03+fwidth(field),abs(fract(field)-.5));
  float relief=.5+.5*sin(field*2.4+.6*sin(x*19.));
  vec3 ground=mix(vec3(.024,.044,.059),light*.71,exp(-depth*9.)*(.39+.28*relief));
  ground+=light*(contour*.21+.07*relief)*exp(-depth*3.);
  return mix(sky,ground,1.-smoothstep(-.003,.003,altitude));
}
void main(){
  vec2 p=(vUV-uCenter)*vec2(uAspect,1.);
  float t=uTime*.055;
  vec3 c=vec3(.012,.020,.038);
  float cloud=exp(-dot(p*vec2(1.18,1.7),p*vec2(1.18,1.7))*5.);
  float folds=.5+.5*sin(6.*p.x-3.*p.y+sin(4.*p.y+t)+.65*sin(7.*p.x-t));
  float arc=exp(-7.*abs(p.y-.14*sin(p.x*4.+t)-.07*sin(p.x*9.-t)));
  c+=vec3(.015,.094,.121)*cloud*(.35+.65*folds)+vec3(.014,.032,.051)*arc*cloud;
  c+=vec3(.078,.023,.022)*exp(-dot(p-vec2(.27,.14),p-vec2(.27,.14))*18.);
  vec2 sky=(vUV*vec2(uAspect,1.)+uPointer*.0009)*142.;
  vec2 cell=floor(sky), f=fract(sky)-vec2(hash(cell+1.),hash(cell+3.));
  float star=step(.973,hash(cell))*(1.-smoothstep(.015,.18,length(f)));
  c+=vec3(.47,.65,.74)*star*(.34+.48*hash(cell+4.))*(.84+.16*sin(uTime+.7*cell.x));
  c=mix(c,landscape(c,vUV,t),smoothstep(.58,.97,uBoot));
  float grid=1.-smoothstep(.0,.018,min(abs(fract(p.x*13.)-.5),abs(fract(p.y*13.)-.5)));
  c+=vec3(.06,.17,.21)*grid*cloud*(1.-smoothstep(.38,.8,uBoot));
  c=mix(c, c*vec3(.55,.67,1.1),uMenu*.65);
  c+= (hash(gl_FragCoord.xy)-.5)*.009;
  gl_FragColor=vec4(c*(.15+.85*smoothstep(.0,.32,uBoot)),1.);
}`
