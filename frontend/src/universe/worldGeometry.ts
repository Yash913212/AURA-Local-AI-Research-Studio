import * as THREE from 'three'
import {rng} from './plasma'

export const modelColors=['#b4ebfa','#ef9c88','#add2ac','#bfb4f0','#e3c58a','#85ccce']
export function modelPosition(index:number,count:number) {
  if(count===1)return new THREE.Vector3()
  const cols=Math.max(2,Math.ceil(Math.sqrt(count)))
  const rows=Math.ceil(count/cols), row=Math.floor(index/cols)
  const used=Math.min(cols,count-row*cols)
  return new THREE.Vector3((index%cols-(used-1)/2)*(2.07/Math.max(1,cols-1)),
    ((rows-1)/2-row)*(1.78/Math.max(1,rows-1)),.15*Math.sin(index*2))
}

export function modelGeometry(index:number){
  switch(index%6){
    case 0:return new THREE.IcosahedronGeometry(.35,1)
    case 1:return new THREE.TorusKnotGeometry(.245,.077,80,8,2,3)
    case 2:return new THREE.OctahedronGeometry(.44,0)
    case 3:return new THREE.DodecahedronGeometry(.36,0)
    case 4:return new THREE.TorusGeometry(.275,.082,8,28)
    default:return new THREE.TetrahedronGeometry(.42,0)
  }
}

export function tracerGeometry(index:number){
  const random=rng(497+index*13),g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(Float32Array.from({length:84*3},random),3))
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(),.82)
  return g
}

export const tracerVertex=`
uniform float uTime,uFocus;
varying float vPower;
void main(){
  float angle=position.x*6.2831853+uTime*(.13+.08*position.y);
  float radius=.43+position.y*.18-uFocus*.06;
  float tilt=.22+position.z*1.8;
  vec3 p=vec3(cos(angle)*radius,sin(angle)*radius*cos(tilt),sin(angle)*radius*sin(tilt));
  p+=.026*vec3(sin(angle*3.+uTime*.13),cos(angle*2.),0.);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  gl_PointSize=1.+(position.z+uFocus)*1.25;
  vPower=(.15+position.z*.45)*(1.+uFocus*.55);
}`
export const tracerFragment=`
uniform vec3 uColor;
varying float vPower;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=dot(p,p);
  if(r>1.)discard;
  gl_FragColor=vec4(uColor,(1.-r)*vPower);
}`

// Coordinates provide the spatial measurement field. Metric values are supplied by
// the adjacent accessible benchmark readout; these axes do not encode sample data.
export function measurementGeometry(){
  const pts:number[]=[]
  for(let i=0;i<=12;i++){
    const d=(i-6)*.215
    pts.push(-1.29,-.83,d,1.29,-.83,d,d,-.83,-1.29,d,-.83,1.29)
    pts.push(-1.29,-.83,d,-1.29,-.79,d,1.29,-.83,d,1.29,-.79,d)
    if(i%2===0){
      pts.push(d,-.83,-1.29,d,1.24,-1.29)
      for(let j=0;j<7;j++){
        const h=-.82+j*.315
        pts.push(d,h,-1.29,d+.06,h,-1.29)
      }
    }
  }
  for(let i=0;i<7;i++){const h=-.82+i*.315;pts.push(-1.29,h,-1.29,1.29,h,-1.29)}
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3))
  return g
}

export function orbitalGeometry(){
  const pts:number[]=[]
  for(let a=0;a<3;a++){
    const transform=new THREE.Euler(.50+a*.31,.13-a*.27,-.42+a*.27)
    for(let k=0;k<280;k++){
      if((k+a*5)%37<4)continue
      for(let end=k;end<=k+1;end++){
        const t=end/280*Math.PI*2
        const v=new THREE.Vector3((1.85+a*.17)*Math.cos(t),(1.11+a*.11)*Math.sin(t),0).applyEuler(transform)
        pts.push(v.x,v.y,v.z)
      }
    }
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pts,3))
  return g
}
