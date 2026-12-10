import {useCallback, useLayoutEffect, useRef, useState} from 'react'
import type {RefObject} from 'react'
import {gsap} from 'gsap'
import {ScrollTrigger} from 'gsap/ScrollTrigger'
import type {UniverseState} from './ExperienceCanvas'

gsap.registerPlugin(ScrollTrigger)

export function useScrollStory(root:RefObject<HTMLElement|null>, world:RefObject<UniverseState>, reduced:boolean) {
  const [chapter,showChapter]=useState(0)
  const [tourPlaying,setTourPlaying]=useState(false)
  const trigger=useRef<ScrollTrigger|null>(null)
  useLayoutEffect(()=>{
    const section=root.current
    if(!section)return
    const stage=section.querySelector<HTMLElement>('.story-stage')!
    const masthead=()=>Number.parseFloat(getComputedStyle(stage).top)||0
    let previousChapter=-1
    const paint=()=>{
      const value=world.current.progress
      section.style.setProperty('--journey',String(value/4))
      const next=Math.round(value)
      if(next!==previousChapter){previousChapter=next;showChapter(next)}
    }
    // Ease the scene, never the native wheel/touch scroll position. quickTo
    // reuses one tween and becomes idle once the camera catches up.
    const follow=gsap.quickTo(world.current,'progress',{duration:.24,ease:'power2.out',onUpdate:paint})
    const sync=(timeline:ScrollTrigger,immediate=false)=>{
      const value=timeline.progress*4
      if(reduced||immediate){
        follow.tween.pause()
        world.current.progress=reduced?Math.round(value):value
        paint()
      }else follow(value)
    }
    // The browser pins the stage with position:sticky. ScrollTrigger measures
    // that same interval, including toolbar and viewport changes on mobile.
    const story=ScrollTrigger.create({
      trigger:section,start:()=>`top top+=${masthead()}`,
      end:()=>`+=${Math.max(1,section.offsetHeight-stage.offsetHeight)}`,
      onUpdate:timeline=>sync(timeline),onRefresh:timeline=>sync(timeline,true),invalidateOnRefresh:true
    })
    trigger.current=story
    let resizeFrame=0
    const resize=new ResizeObserver(()=>{
      cancelAnimationFrame(resizeFrame)
      resizeFrame=requestAnimationFrame(()=>story.refresh())
    })
    resize.observe(stage)
    return ()=>{resize.disconnect();cancelAnimationFrame(resizeFrame);follow.tween.kill();story.kill();trigger.current=null}
  },[root,world,reduced])
  const jump=useCallback((chapter:number)=>{
    const story=trigger.current
    if(!story)return
    const top=story.start+(story.end-story.start)*Math.max(0,Math.min(4,chapter))/4
    window.scrollTo({top,behavior:reduced?'instant':'smooth'})
  },[reduced])
  // Drive the real scroll position so the chapters, camera and accessible
  // controls all follow the same path as manual exploration.
  useLayoutEffect(()=>{
    if(!tourPlaying)return
    const story=trigger.current
    if(reduced||!story){setTourPlaying(false);return}
    const stop=()=>setTourPlaying(false)
    const clock={chapter:0}
    const timeline=gsap.timeline({onComplete:stop})
    const locate=()=>window.scrollTo({top:story.start+(story.end-story.start)*clock.chapter/4,behavior:'instant'})
    locate()
    const holds=[2.8,4,6,5]
    for(let i=0;i<holds.length;i++){
      timeline.to(clock,{chapter:i+1,delay:holds[i],duration:1.35,ease:'sine.inOut',onUpdate:locate})
    }
    const hidden=()=>{if(document.hidden)stop()}
    const takeControl=(event:Event)=>{
      if(event.target instanceof Element&&event.target.closest('[data-tour-control]'))return
      stop()
    }
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape')stop();else takeControl(event)}
    window.addEventListener('wheel',stop,{passive:true})
    window.addEventListener('pointerdown',takeControl,true)
    window.addEventListener('keydown',key,true)
    document.addEventListener('visibilitychange',hidden)
    return ()=>{
      timeline.kill()
      window.removeEventListener('wheel',stop)
      window.removeEventListener('pointerdown',takeControl,true)
      window.removeEventListener('keydown',key,true)
      document.removeEventListener('visibilitychange',hidden)
    }
  },[tourPlaying,reduced])
  return {chapter,jump,tourPlaying,setTourPlaying}
}
