import {useEffect,useRef} from 'react'
import type {RefObject} from 'react'
import {gsap} from 'gsap'

export function MagneticCursor({stage,disabled}: {stage:RefObject<HTMLDivElement|null>;disabled:boolean}) {
  const dot=useRef<HTMLSpanElement>(null)
  useEffect(()=>{
    const host=stage.current,el=dot.current
    if(!host||!el||disabled||!matchMedia('(hover:hover) and (pointer:fine)').matches)return
    const setX=gsap.quickTo(el,'x',{duration:.22,ease:'power3.out'})
    const setY=gsap.quickTo(el,'y',{duration:.22,ease:'power3.out'})
    let magnetic:HTMLElement|null=null
    function release(){
      if(magnetic){magnetic.style.removeProperty('translate');magnetic=null}
    }
    function hide(){el!.hidden=true;release()}
    function move(event:PointerEvent){
      const target=event.target
      if(!(target instanceof Element))return
      const action=target.closest<HTMLElement>('[data-cursor]')
      const model=target.closest('button')&&target.closest('.universe-stage')
      const overCanvas=!!target.closest('canvas')
      if(!action&&!overCanvas&&!model){hide();return}
      release()
      if(action?.matches('button.story-action')){
        const box=action.getBoundingClientRect()
        action.style.translate=`${(event.clientX-box.left-box.width/2)*.055}px ${(event.clientY-box.top-box.height/2)*.12}px`
        magnetic=action
      }
      const label=action?.dataset.cursor || (model?'Select model':host!.dataset.chapter==='2'?'Select model':event.buttons?'Drag':'Explore')
      const bounds=host!.getBoundingClientRect()
      el!.textContent=label;el!.hidden=false
      setX(event.clientX-bounds.left+14);setY(event.clientY-bounds.top+14)
    }
    host.addEventListener('pointermove',move);host.addEventListener('pointerleave',hide)
    return ()=>{host.removeEventListener('pointermove',move);host.removeEventListener('pointerleave',hide);hide();setX.tween.kill();setY.tween.kill()}
  },[stage,disabled])
  return <span ref={dot} className="universe-cursor" aria-hidden="true" hidden/>
}
