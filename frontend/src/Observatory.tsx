import {lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react'
import {ArrowDown, ArrowRight, ArrowUpRight, Pause, Play, RotateCcw} from 'lucide-react'
import type {CSSProperties} from 'react'
import {gsap} from 'gsap'
import {useAura} from './aura'
import type {Overview, WorkspaceActions} from './types'
import {num} from './api'
import {CinematicIntro} from './universe/CinematicIntro'
import {MagneticCursor} from './universe/MagneticCursor'
import {ModelConstellation, orderModels} from './universe/ModelConstellation'
import {openModelWorkspace} from './modelHandoff'
import {useScrollStory} from './universe/ScrollStory'
import type {UniverseState} from './universe/ExperienceCanvas'
import './observatory.css'
import {rooms} from './rooms'
import './architecture.css'

const ExperienceCanvas=lazy(()=>import('./universe/ExperienceCanvas'))
const introKey='aura.architecture.intro.seen'
const chapters=rooms
function TextReveal({chapter,reduced}:{chapter:number;reduced:boolean}){
  const el=useRef<HTMLHeadingElement>(null)
  useLayoutEffect(()=>{
    if(reduced||!el.current)return
    const ctx=gsap.context(()=>{
      gsap.fromTo('.story-word',{yPercent:106,rotate:2},{yPercent:0,rotate:0,duration:.64,stagger:.067,ease:'power3.out'})
    },el)
    return ()=>ctx.revert()
  },[chapter,reduced])
  const item=chapters[chapter]
  return <h1 className="story-title" ref={el} aria-label={item.title+' '+item.accent}><span><b className="story-word">{item.title}</b></span>{' '}<span><em className="story-word">{item.accent}</em></span></h1>
}
function readIntroSeen(){try{return sessionStorage.getItem(introKey)==='1'}catch{return false}}

export default function Observatory({overview,go}:{overview?:Overview;go:WorkspaceActions['go']}){
  const {reduced}=useAura()
  const section=useRef<HTMLElement>(null),stage=useRef<HTMLDivElement>(null)
  const [playing,intro]=useState(()=>!reduced&&!readIntroSeen())
  const [ready,setReady]=useState(false),[paused,pause]=useState(false)
  const [selected,pick]=useState(''),[hovered,hover]=useState<string|null>(null)
  const world=useRef<UniverseState>({progress:0,boot:playing?0:1,pointerX:0,pointerY:0,selected:'',hovered:'',menu:false,paused:false,active:true})
  const {chapter,jump,tourPlaying,setTourPlaying}=useScrollStory(section,world,reduced)
  const item=chapters[chapter]
  const models=useMemo(()=>orderModels(overview?.models||[]),[overview?.models])
  const measurements=useMemo(()=>{
    const latest=new Map<string,number>()
    for(const report of overview?.reports||[]){
      if(report.kind!=='benchmark'||report.status!=='complete')continue
      for(const sample of report.summary||[]){
        if(sample.tokens_per_second_mean!=null&&!latest.has(sample.model))latest.set(sample.model,sample.tokens_per_second_mean)
      }
    }
    return Array.from(latest,([model,speed])=>({model,speed}))
  },[overview?.reports])
  const markReady=useCallback(()=>setReady(true),[])
  const finish=useCallback(()=>{
    try{sessionStorage.setItem(introKey,'1')}catch{/* Browser storage may be disabled. */}
    world.current.boot=1;intro(false)
  },[])
  useLayoutEffect(()=>{
    world.current.paused=paused||reduced
    if(!playing)world.current.boot=1
    if(playing&&reduced)finish()
  },[paused,reduced,playing,finish])
  useEffect(()=>{
    const host=stage.current
    if(!host)return
    let visible=true
    const visibility=()=>{world.current.active=visible&&!document.hidden}
    const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;visibility()})
    io.observe(host)
    const menu=(e:Event)=>{world.current.menu=Boolean((e as CustomEvent<boolean>).detail)}
    window.addEventListener('aura:menu',menu);document.addEventListener('visibilitychange',visibility)
    return ()=>{io.disconnect();window.removeEventListener('aura:menu',menu);document.removeEventListener('visibilitychange',visibility)}
  },[])
  const choose=useCallback((name:string)=>{world.current.selected=name;pick(name);hover(null)},[])
  const preview=useCallback((name:string|null)=>{world.current.hovered=name||'';hover(name)},[])
  const replay=()=>{window.scrollTo({top:0,behavior:'instant'});pause(false);world.current.boot=0;intro(true)}
  const report=overview?.reports.find(r=>r.kind==='benchmark'&&r.status==='complete'&&r.summary?.some(s=>s.tokens_per_second_mean!=null))
  const measured=report?.summary.find(s=>s.tokens_per_second_mean!=null)
  function enterLaboratory(){
    const chatModel=models.find(m=>m.name===selected&&m.kind==='chat')||models.find(m=>m.kind==='chat')
    if(chatModel)openModelWorkspace(chatModel.name,'AI Playground',go)
    else go('AI Playground')
  }
  return <section className="scroll-story" ref={section} aria-label="Explore the Aura universe">
    <div className="story-stage" ref={stage} data-chapter={chapter} data-intro={playing} onPointerMove={e=>{
      if(e.pointerType==='touch')return
      const bounds=e.currentTarget.getBoundingClientRect()
      world.current.pointerX=2*(e.clientX-bounds.left)/bounds.width-1
      world.current.pointerY=2*(e.clientY-bounds.top)/bounds.height-1
    }} onPointerLeave={()=>{world.current.pointerX=0;world.current.pointerY=0}}>
      <div className="universe-stage"><Suspense fallback={null}><ExperienceCanvas state={world} models={models} measurements={measurements} onModel={choose} onHover={preview} onReady={markReady}/></Suspense></div>
      {playing&&<CinematicIntro world={world} ready={ready} finish={finish}/>}
      <div className="story-foreground" inert={playing} aria-hidden={playing}>
        <div className="story-tools">
          <button className="story-inventory" onClick={()=>jump(2)}><i/>{overview?.connected?`${models.length} installed models`:'Model inventory'} <ArrowUpRight size={12}/></button>
          <div>{tourPlaying&&<button data-tour-control className="tour-stop" onClick={()=>setTourPlaying(false)}>End tour</button>}<button title="Replay intro" aria-label="Replay intro" disabled={reduced} onClick={replay}><RotateCcw size={14}/></button><button disabled={reduced} onClick={()=>pause(v=>!v)} aria-label={paused?'Resume scene motion':'Pause scene motion'}>{paused||reduced?<Play size={13}/>:<Pause size={13}/>}</button></div>
        </div>
        <div className="chapter-content" key={chapter}>
          <div className="chapter-label">{item.name}<i/><span>{chapter+1} / 5</span></div>
          <TextReveal chapter={chapter} reduced={reduced}/>
          {item.description&&<p className="story-description">{item.description}</p>}
          {chapter===0&&<div className="story-entry"><button className="story-action" data-tour-control onClick={()=>{
            if(reduced||tourPlaying){setTourPlaying(false);jump(1)}
            else{pause(false);setTourPlaying(true)}
          }}>{reduced||tourPlaying?'Explore next chapter':'Play guided tour'}{reduced||tourPlaying?<ArrowDown size={15}/>:<Play size={14}/>}</button><button className="story-shortcut" onClick={()=>go('AI Playground')}>Open workspace <ArrowUpRight size={13}/></button></div>}
          {chapter===1&&<button className="story-action" onClick={()=>jump(2)}>Explore installed models <ArrowRight size={15}/></button>}
          {chapter===2&&<ModelConstellation models={models} selected={selected} hovered={hovered} choose={choose} overview={overview} go={go}/>}
          {chapter===3&&<>{measured?<div className="story-result">
            <strong>{num(measured.tokens_per_second_mean)} <small>tok/s</small></strong>
            <div><b>{measured.model}</b><span>Mean generation rate · {measured.trials} {measured.trials===1?'trial':'trials'}</span></div>
          </div>:<p className="story-description">Run a local benchmark to measure generation speed and latency.</p>}
          {measurements.length>1&&<dl className="story-result-list" aria-label="Latest measured generation rates">{measurements.slice(0,4).map(m=><div key={m.model} style={{'--length':(m.speed/Math.max(1,...measurements.map(s=>s.speed))*100)+'%'} as CSSProperties}><dt>{m.model}</dt><dd>{num(m.speed)} tok/s</dd></div>)}</dl>}
          <button className="story-action" data-cursor="Run test"  onClick={()=>go('Benchmark Lab')}>Open benchmark lab <ArrowUpRight size={16}/></button></>}
          {chapter===4&&<div className="lab-destinations"><button className="story-action" onClick={enterLaboratory}>Enter the workspace <ArrowUpRight size={16}/></button><div><button onClick={()=>go('Model Arena')}>Compare models <ArrowUpRight size={13}/></button><button onClick={()=>go('Benchmark Lab')}>Run a benchmark <ArrowUpRight size={13}/></button></div></div>}
        </div>
        <div className="walk-instruction"><span/><ArrowDown size={14}/><span>{chapter===4?'You have arrived':'Scroll to walk through'}</span></div><footer className="story-footer">
          <nav aria-label="Story chapters">{chapters.map((c,i)=><button key={c.name} style={{'--chapter':i} as CSSProperties} aria-current={chapter===i?'step':undefined} aria-label={'Chapter '+(i+1)+', '+c.name} onClick={()=>jump(i)}><i/><span>{c.name}</span></button>)}</nav>
          <button className="story-telemetry" onClick={()=>document.querySelector('#telemetry-title')?.scrollIntoView({behavior:reduced?'instant':'smooth'})}>System telemetry <ArrowDown size={13}/></button>
        </footer>
      </div>
      <MagneticCursor stage={stage} disabled={reduced||playing}/>
    </div>
  </section>
}
