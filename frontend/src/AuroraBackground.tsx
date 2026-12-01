import {memo,useEffect,useRef} from 'react'
import {useAura} from './aura'
import './atmosphere.css'

const ParticleField=memo(function ParticleField({quiet}:{quiet:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
   const el=ref.current,ctx=el?.getContext('2d')
   if(!el||!ctx||quiet)return
   let raf=0,last=0,time=0,w=0,h=0,mx=0,my=0
   const seeds=Array.from({length:54},(_,i)=>({x:(i*.618)%1,y:(i*.754)%1,z:.2+(i%7)/8}))
   const resize=()=>{w=el.width=innerWidth/2;h=el.height=innerHeight/2}
   const move=(e:PointerEvent)=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5}
   function draw(now:number){if(document.hidden||!ctx)return
     if(now-last>=65){time+=Math.min(.1,(now-last)/1000);last=now;ctx.clearRect(0,0,w,h)
       seeds.forEach(({x,y,z},i)=>{const px=(x*w+time*z*.95+mx*z*8)%w,py=y*h+Math.sin(time*.19+i)*3+my*z*6
         ctx.fillStyle='rgba(178,184,255,'+(.16+z*.23)+')';ctx.beginPath();ctx.arc(px,py,.4+z*.5,0,Math.PI*2);ctx.fill()
         if(i%9===0){ctx.strokeStyle='rgba(151,164,245,.12)';ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+13,py-5);ctx.stroke()}
       })
     }raf=requestAnimationFrame(draw)
   }
   const restart=()=>{cancelAnimationFrame(raf);if(!document.hidden)raf=requestAnimationFrame(draw)}
   resize();restart();window.addEventListener('resize',resize);window.addEventListener('pointermove',move,{passive:true});document.addEventListener('visibilitychange',restart)
   return()=>{cancelAnimationFrame(raf);ctx.clearRect(0,0,w,h);window.removeEventListener('resize',resize);window.removeEventListener('pointermove',move);document.removeEventListener('visibilitychange',restart)}
 },[quiet])
 return <canvas ref={ref}/>
})
export default function AuroraBackground(){
 const {phase,page,model,reduced}=useAura()
 const host=useRef<HTMLDivElement>(null)
 useEffect(()=>{
   if(reduced)return
   const onMove=(e:PointerEvent)=>{host.current?.style.setProperty('--ax',((e.clientX/innerWidth-.5)*15)+'px');host.current?.style.setProperty('--ay',((e.clientY/innerHeight-.5)*10)+'px')}
   window.addEventListener('pointermove',onMove,{passive:true});return()=>window.removeEventListener('pointermove',onMove)
 },[reduced])
 const hue=(page.length*3+model.length*2)%35
 return <div className="aurora-background" ref={host} data-testid="aurora-background" data-phase={phase} aria-hidden="true"><div className="aurora-light" style={{filter:'hue-rotate('+hue+'deg)'}}><i/><b/></div><div className="aurora-grid"/><ParticleField quiet={reduced||['thinking','benchmarking','generating'].includes(phase)}/></div>
}
