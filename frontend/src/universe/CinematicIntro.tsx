import {useLayoutEffect, useRef} from 'react'
import type {RefObject} from 'react'
import {gsap} from 'gsap'
import {SkipForward} from 'lucide-react'
import type {UniverseState} from './ExperienceCanvas'

export function CinematicIntro({world, ready, finish}:{
  world:RefObject<UniverseState>; ready:boolean; finish:()=>void
}) {
  const root=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    if(!ready || !root.current)return
    const context=gsap.context(()=>{
      const timeline=gsap.timeline({onComplete:finish})
      timeline.fromTo(world.current,{boot:0},{boot:1,duration:3.6,ease:'none'},0)
        .fromTo('.boot-light',{scale:.3,opacity:0},{scale:1,opacity:.8,duration:.55},0)
        .to('.boot-light',{opacity:0,duration:.7},.65)
        .fromTo('.boot-grid',{opacity:0},{opacity:.45,duration:.6},.5)
        .to('.boot-grid',{opacity:0,duration:.8},1.55)
        .fromTo('.boot-name span',{yPercent:112,y:0,rotate:5,visibility:'visible'},{yPercent:0,y:0,rotate:0,stagger:.055,duration:.58,ease:'power3.out'},1.92)
        .fromTo('.boot-caption',{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:.5},2.12)
        .to('.boot-identity',{scale:1.16,opacity:0,duration:.6,ease:'power2.in'},2.94)
        .fromTo('.boot-rule i',{scaleX:0},{scaleX:1,duration:3.55,ease:'none'},0)
    },root)
    return ()=>context.revert()
  },[world,ready,finish])
  return <div className="boot-screen" ref={root} role="region" aria-label="Aura introduction">
    <div className="boot-light"/><div className="boot-grid"/>
    <div className="boot-identity"><div className="boot-name" aria-label="Aura">{Array.from('AURA',(c,i)=><span key={i} aria-hidden="true">{c}</span>)}</div>
    <div className="boot-caption">Local AI<br/>Research Studio</div></div>
    <div className="boot-controls"><div className="boot-rule"><i/></div><button onClick={finish}>Skip intro <SkipForward size={13}/></button></div>
  </div>
}

