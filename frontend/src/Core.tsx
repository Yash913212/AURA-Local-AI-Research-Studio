import {memo,useEffect,useRef} from 'react'
import {createCoreScene} from './coreScene'
import {useAura} from './aura'
import './atmosphere.css'

export default memo(function NeuralCore({compact=false}:{compact?:boolean}){
 const host=useRef<HTMLDivElement>(null)
 const {phase,progress,model,mode,reduced}=useAura()
 const state=useRef({phase,progress,model})
 useEffect(()=>{state.current={phase,progress,model}},[phase,progress,model])
 useEffect(()=>{
   const el=host.current
   if(!el||reduced)return
   const canvas=document.createElement('canvas')
   let scene:ReturnType<typeof createCoreScene>
   try{scene=createCoreScene(canvas,mode==='cinematic',compact)}catch{return}
   if(!scene)return
   const graphics=scene
   el.appendChild(canvas);el.classList.add('rendering')
   let raf=0,last=0,dx=0,dy=0,hover=false,visible=true
   const cinematic=mode==='cinematic'
   const restingDpr=Math.min(devicePixelRatio,cinematic?1.45:1)
   let dpr=restingDpr
   const resizeSurface=()=>graphics.setSize(Math.max(1,el.clientWidth),Math.max(1,el.clientHeight),dpr)
   function draw(now:number){
     if(!visible||document.hidden)return
     const busy=['thinking','generating','benchmarking'].includes(state.current.phase)
     const nextDpr=busy?Math.min(restingDpr,.75):restingDpr
     if(nextDpr!==dpr){dpr=nextDpr;resizeSurface()}
     if(now-last>=(busy?80:cinematic?16:32)){
       graphics.draw(Math.min(.1,(now-last)/1000),dx,dy,hover,{...state.current,cinematic,dpr})
       last=now
     }
     raf=requestAnimationFrame(draw)
   }
   const restart=()=>{cancelAnimationFrame(raf);last=0;if(visible&&!document.hidden)raf=requestAnimationFrame(draw)}
   const resize=()=>{resizeSurface();restart()}
   const move=(e:PointerEvent)=>{const r=el.getBoundingClientRect();dx=2*(e.clientX-r.left)/r.width-1;dy=2*(e.clientY-r.top)/r.height-1;hover=true}
   const leave=()=>{dx=dy=0;hover=false}
   const ro=new ResizeObserver(resize);ro.observe(el)
   const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;restart()});io.observe(el)
   document.addEventListener('visibilitychange',restart);el.addEventListener('pointermove',move);el.addEventListener('pointerleave',leave);resize()
   return()=>{cancelAnimationFrame(raf);ro.disconnect();io.disconnect();document.removeEventListener('visibilitychange',restart);el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',leave);graphics.dispose();canvas.remove();el.classList.remove('rendering')}
 },[mode,reduced,compact])
 return <div ref={host} aria-hidden="true" data-testid="neural-core" data-phase={phase} className={'neural-core'+(compact?' compact':'')}><img src="/aura-core.svg" alt=""/></div>
})
