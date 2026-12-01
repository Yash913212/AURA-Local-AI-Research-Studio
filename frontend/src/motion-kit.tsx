import {useEffect, useId, useRef} from 'react'
import type {CSSProperties, ReactNode} from 'react'
import {motion} from 'motion/react'
import {useAura} from './aura'

export function FadeReveal({children}:{children:ReactNode}) {
  const {reduced}=useAura()
  return <motion.div variants={{hidden:{opacity:0,y:reduced?0:7},shown:{opacity:1,y:0}}} transition={{duration:.32}}>{children}</motion.div>
}
export function StaggerContainer({children,className}:{children:ReactNode;className?:string}) {
  const {reduced}=useAura()
  return <motion.div className={className} initial={reduced?false:'hidden'} animate="shown" variants={{shown:{transition:{staggerChildren:.055}}}}>{children}</motion.div>
}
export function PageTransition({children}:{children:ReactNode}) {
  const {reduced}=useAura()
  return <motion.div className="page-transition" initial={reduced?false:{opacity:.55,y:8}} animate={{opacity:1,y:0}} transition={{duration:.38,ease:[.2,.8,.2,1]}}>{children}</motion.div>
}
export function MagneticButton({children,onClick,secondary=false}:{children:ReactNode;onClick:()=>void;secondary?:boolean}) {
  const {reduced}=useAura()
  return <button className={'aura-button '+(secondary?'alternative':'launch')} onClick={onClick}
    onPointerMove={e=>{if(reduced||e.pointerType!=='mouse')return;const r=e.currentTarget.getBoundingClientRect();e.currentTarget.style.setProperty('--mx',((e.clientX-r.left)/r.width*4-2)+'px');e.currentTarget.style.setProperty('--my',((e.clientY-r.top)/r.height*4-2)+'px')}}
    onPointerLeave={e=>{e.currentTarget.style.removeProperty('--mx');e.currentTarget.style.removeProperty('--my')}}><span>{children}</span></button>
}
export function StatusPulse({online=true}:{online?:boolean}) {return <i aria-hidden="true" className={'status-pulse '+(online?'on':'')}/>}
export function GlowBorder({children,className}:{children:ReactNode;className?:string}) {return <div className={'glow-border '+(className??'')}>{children}</div>}
export function HoverLift({children}:{children:ReactNode}) {return <div className="hover-lift">{children}</div>}
export function ScrollReveal({children}:{children:ReactNode}) {
  const {reduced}=useAura()
  return <motion.div initial={reduced?false:{opacity:.75,y:9}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.05}} transition={{duration:.45}}>{children}</motion.div>
}
export function AnimatedCounter({value,digits=0}:{value:number|null;digits?:number}) {
  const el=useRef<HTMLSpanElement>(null),previous=useRef<number|null>(value)
  const {reduced}=useAura()
  useEffect(()=>{
    const node=el.current
    if(!node)return
    if(value==null){node.textContent='—';previous.current=null;return}
    const from=previous.current??value
    previous.current=value
    if(reduced||document.hidden||from===value){node.textContent=value.toFixed(digits);return}
    const start=performance.now();let frame=0
    function draw(now:number){
      const t=Math.min(1,(now-start)/360)
      node!.textContent=(from+(value!-from)*(1-(1-t)**3)).toFixed(digits)
      if(t<1)frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return ()=>cancelAnimationFrame(frame)
  },[value,digits,reduced])
  return <span ref={el}>{value==null?'—':value.toFixed(digits)}</span>
}
export function LiveSparkline({values,color}:{values:(number|null)[];color:string}) {
  const id=useId()
  const points=values.map((v,i)=>v===null?null:{x:2+92*i/Math.max(1,values.length-1),y:31-Math.min(100,Math.max(0,v))*.28})
  const path=points.reduce((d,p,i)=>!p?d:d+(i===0||!points[i-1]?'M':'L')+p.x.toFixed(2)+' '+p.y.toFixed(2)+' ','')
  return <svg className="aura-spark" viewBox="0 0 98 35" aria-hidden="true" style={{'--tone':color} as CSSProperties}><defs><linearGradient id={id}><stop stopColor={color} stopOpacity=".4"/><stop offset="1" stopColor={color}/></linearGradient></defs>
    <path d="M0 33H98" stroke="currentColor" opacity=".12"/><path d={path} stroke={'url(#'+id+')'} fill="none" strokeWidth="1.6" strokeLinejoin="round"/>{points.at(-1)&&<circle cx={points.at(-1)!.x} cy={points.at(-1)!.y} r="2" fill={color}/>}</svg>
}
