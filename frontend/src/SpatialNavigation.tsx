import {useEffect, useRef, useState} from 'react'
import type {CSSProperties} from 'react'
import {ArrowUpRight, ChevronRight, Menu, RefreshCw, SlidersHorizontal, X} from 'lucide-react'
import {useAura} from './aura'
import {StatusPulse} from './motion-kit'
import type {Page} from './types'

const groups = [
  {label:'Explore', pages:['Overview','AI Playground']},
  {label:'Research', pages:['Benchmark Lab','Model Arena','Temperature Lab','Reliability Center','Quantization Studio']},
  {label:'Library & system', pages:['Document Intelligence','Reports','Settings']},
] as const

type Props = {
  page:Page; open:boolean; setOpen:(value:boolean)=>void; go:(page:Page)=>void
  connected?:boolean; apiError:boolean; pending:boolean; refresh:()=>void
}

export default function SpatialNavigation({page,open,setOpen,go,connected,apiError,pending,refresh}:Props) {
  const {mode,setMode} = useAura()
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const [preview,setPreview] = useState<Page>(page)
  const group = groups.find(g=>g.pages.some(p=>p===page))!.label
  const status = connected?'Ollama connected':apiError?'API offline':connected===false?'Ollama offline':'Connecting'
  useEffect(()=>{
    const panel = dialog.current
    if(!open || !panel) return
    setPreview(page)
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panel.showModal()
    panel.querySelector<HTMLButtonElement>('.spatial-close')?.focus({preventScroll:true})
    return ()=>{
      panel.close()
      document.body.style.overflow = originalOverflow
      trigger.current?.focus({preventScroll:true})
    }
  },[open,page])
  useEffect(()=>{
    window.dispatchEvent(new CustomEvent('aura:menu',{detail:open}))
  },[open])
  const close = ()=>setOpen(false)
  const visit = (target:Page)=>{close();go(target)}
  let ordinal = 0
  return <>
    <header className="spatial-masthead">
      <button className="spatial-brand" title="AURA — Local AI Research Studio" aria-label="AURA home" onClick={()=>visit('Overview')}><i aria-hidden="true"/>AURA</button><span className="project-name">Local AI Research Studio</span>
      <div className="spatial-location"><span>{group}</span><ChevronRight size={12}/><b>{page}</b></div>
      <div className="spatial-tools">
        <span className={'connection '+(connected?'online':'')} title={status}><StatusPulse online={!!connected}/><span>{status}</span></span>
        <label className="mode-control" title="Visual quality"><SlidersHorizontal size={13}/><span className="sr-only">Visual mode</span><select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="cinematic">Cinematic</option><option value="balanced">Balanced</option><option value="performance">Performance</option></select></label>
        <button className="icon-btn spatial-refresh" aria-label="Refresh local data" title="Refresh local data" onClick={refresh}><RefreshCw size={14} className={pending?'spin':''}/></button>
        <button ref={trigger} className="spatial-trigger" aria-label="Toggle navigation" aria-haspopup="dialog" aria-expanded={open} aria-controls="spatial-menu" onClick={()=>setOpen(true)}><Menu size={15}/><span>Menu</span></button>
      </div>
    </header>
    <dialog ref={dialog} id="spatial-menu" className="spatial-menu" aria-label="Workspace menu" onCancel={e=>{e.preventDefault();close()}} onKeyDown={e=>{
      if(e.key!=='Tab')return
      const items=dialog.current?.querySelectorAll<HTMLButtonElement>('button')
      if(!items?.length)return
      const first=items[0],last=items[items.length-1]
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }}>
      <div className="spatial-menu-inner">
        <header className="spatial-menu-head"><h2>Workspace menu</h2><button className="spatial-close" onClick={close} aria-label="Close navigation"><span>Close</span><X size={17}/></button></header>
        <nav aria-label="Main navigation" className="spatial-groups">{groups.map(g=><section className="spatial-group" key={g.label}>
          <h3>{g.label}</h3>
          {g.pages.map(p=>{
            const index=ordinal++
            return <div className="spatial-mask" key={p}><button aria-label={p} aria-current={page===p?'page':undefined} onClick={()=>visit(p)} onFocus={()=>setPreview(p)} onPointerEnter={()=>setPreview(p)} style={{'--index':index} as CSSProperties}>
              <span>{p}</span>{p===page?<i className="spatial-current" aria-hidden="true"/>:<ArrowUpRight size={17} aria-hidden="true"/>}
            </button></div>
          })}
        </section>)}</nav>
        <div className="spatial-orbits" aria-hidden="true" style={{'--angle':(groups.flatMap(g=>[...g.pages]).indexOf(preview)*5-22)+'deg'} as CSSProperties}><i/><i/><i/></div>
      </div>
    </dialog>
  </>
}
