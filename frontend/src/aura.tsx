import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react'
import type {ReactNode} from 'react'
import {MotionConfig} from 'motion/react'

export type VisualMode = 'cinematic' | 'balanced' | 'performance'
export type Phase = 'idle' | 'thinking' | 'generating' | 'benchmarking' | 'error' | 'completed'
type Detail = {model?:string; progress?:number|null}
type Aura = {
  mode:VisualMode; setMode:(value:VisualMode)=>void; reduced:boolean; phase:Phase; page:string
  progress:number|null; model:string; selectModel:(value:string)=>void; signal:(phase:Phase, detail?:Detail)=>void
}
const motionMedia = matchMedia('(prefers-reduced-motion: reduce)')
function subscribeMotion(change:()=>void) {
  motionMedia.addEventListener('change',change)
  return ()=>motionMedia.removeEventListener('change',change)
}
const Context = createContext<Aura | null>(null)
export function useAura() {
  const value = useContext(Context)
  if (!value) throw new Error('Aura visuals require the workspace provider.')
  return value
}
export function AuraProvider({children,page,lowEffects,busy,offline}:{children:ReactNode;page:string;lowEffects:boolean;busy:boolean;offline:boolean}) {
  const [mode,setCurrentMode] = useState<VisualMode>(() => {
    const saved=localStorage.getItem('aura.visual-mode')
    return saved==='cinematic'||saved==='performance'?saved:'balanced'
  })
  const [phase,setPhase]=useState<Phase>('idle')
  const [progress,setProgress]=useState<number|null>(null)
  const [model,selectModel]=useState('')
  const timeout=useRef<ReturnType<typeof setTimeout>|null>(null)
  const reduced=useSyncExternalStore(subscribeMotion,()=>motionMedia.matches)||lowEffects||mode==='performance'
  const setMode=useCallback((next:VisualMode)=>{localStorage.setItem('aura.visual-mode',next);setCurrentMode(next)},[])
  const signal=useCallback((next:Phase, detail:Detail={})=>{
    if(timeout.current)clearTimeout(timeout.current)
    setPhase(next)
    setProgress(typeof detail.progress==='number'?Math.max(0,Math.min(1,detail.progress)):null)
    if(detail.model)selectModel(detail.model)
    if(next==='completed'||next==='error')timeout.current=setTimeout(()=>setPhase('idle'),next==='completed'?1700:2200)
  },[])
  useEffect(()=>()=>{if(timeout.current)clearTimeout(timeout.current)},[])
  useEffect(()=>{signal('idle')},[page,signal])
  useEffect(()=>{if(offline)signal('error')},[offline,signal])
  const activePhase=phase==='idle'&&busy?'thinking':phase
  const value=useMemo(()=>({mode,setMode,reduced,phase:activePhase,progress,model,page,selectModel,signal}),[mode,setMode,reduced,activePhase,progress,model,page,signal])
  useEffect(()=>{
    const root=document.documentElement
    root.dataset.visualMode=mode
    root.dataset.motion=reduced?'quiet':'full'
    const visibility=()=>{root.dataset.visibility=document.hidden?'hidden':'visible'}
    visibility();document.addEventListener('visibilitychange',visibility)
    return()=>document.removeEventListener('visibilitychange',visibility)
  },[reduced,mode])
  return <Context.Provider value={value}><MotionConfig reducedMotion={reduced?'always':'user'}>{children}</MotionConfig></Context.Provider>
}
