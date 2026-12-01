import { lazy, memo, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {Activity, ArrowUp, Check, ChevronDown, Copy, Cpu, History, MessageSquare, PanelRight, Plus, Pencil, RefreshCw, SlidersHorizontal, Square, Trash2, UserRound, Waves} from 'lucide-react'
import type {Conversation,Generation, Message, Model, Settings, WorkspaceActions} from './types'
import {api,post,readStream,errorMessage,responseError,num,type UsageEvent} from './api'
import {ErrorBox,Field,Loading} from './ui'
import Markdown from './Markdown'
import {useAura} from './aura'
import './workspaces-aura.css'
const NeuralCore = lazy(()=>import('./Core'))
const starters=[
 {title:'Compare two approaches',prompt:'Compare keyword search with semantic search for a private document library. Give one example where each approach works well.'},
 {title:'Turn notes into JSON',prompt:'Turn these project notes into JSON with fields for task, owner and due day. Maya will test the offline installer on Tuesday. Leon will review the results on Friday.'},
]
type Props=WorkspaceActions & {models:Model[];initialId:string;initialModel?:string;setInitialId:(s:string)=>void;settings?:Settings}
function Stats({metrics}:{metrics:Generation}) {return <div className="stats-inline"><span>{num(metrics.prompt_tokens,0)} prompt tokens</span><span>{num(metrics.tokens_generated,0)} output tokens</span><span>{num(metrics.tokens_per_sec)} tok/s</span><span>{num(metrics.time_to_first,2)}s TTFT</span><span>{num(metrics.total_duration,2)}s total</span></div>}
const SavedMessage=memo(function SavedMessage({m,i,copied,copy}:{m:Message;i:number;copied:boolean;copy:(content:string,index:number)=>void}){
 return <article className={'message aw-message '+m.role}><div className="message-heading"><b>{m.role==='user'?<UserRound size={13}/>:<Waves size={15}/>} {m.role==='user'?'You':'Assistant'}</b>{m.role==='assistant'&&<button aria-label="Copy response" title="Copy response" className="icon-btn" onClick={()=>copy(m.content,i)}>{copied?<Check size={14}/>:<Copy size={14}/>}</button>}</div><Markdown text={m.content}/>{m.role==='assistant'&&m.metrics&&<Stats metrics={m.metrics}/>}</article>
})
export default function Chat({models,initialId,initialModel,setInitialId,settings,notify,refresh}:Props) {
 const {selectModel,signal,phase}=useAura()
 const [inspector,setInspector]=useState(true)
 const [historyOpen,setHistoryOpen]=useState(!initialModel)
 const [list,setList]=useState<Conversation[]>([]),[current,setCurrent]=useState<Conversation>(),[prompt,setPrompt]=useState(''),[draft,setDraft]=useState(''),[working,setWorking]=useState(false),[error,setError]=useState(''),[loading,setLoading]=useState(true)
 const [model,setModel]=useState(initialModel??''),[controls,setControls]=useState(false),[override,setOverride]=useState<Partial<Settings>>({}),[elapsed,setElapsed]=useState(0),[copied,setCopied]=useState(-1),[confirmClear,setConfirmClear]=useState(false)
 const [usage,setUsage]=useState<UsageEvent|null>(null)
 const [title,setTitle]=useState<string|null>(null)
 const copy=useCallback(async(content:string,index:number)=>{
   try{await navigator.clipboard.writeText(content);setCopied(index);notify('Response copied')}
   catch(e){setError(errorMessage(e))}
 },[notify])
 const transcript=useRef<HTMLDivElement>(null),follow=useRef(true)
 const composer=useRef<HTMLTextAreaElement>(null)
 useEffect(()=>{
   if(working&&follow.current&&transcript.current)transcript.current.scrollTop=transcript.current.scrollHeight
 },[draft,working])
 async function rename(){
   if(!current||!title?.trim())return
   try{
     const updated=await api<Conversation>('/conversations/'+current.id,{method:'PATCH',body:JSON.stringify({title:title.trim()})})
     setCurrent(updated);setTitle(null);await lists();refresh();notify('Conversation renamed')
   }catch(e){setError(errorMessage(e))}
 }
 const alive=useRef(true),controller=useRef<AbortController|null>(null),activeId=useRef(''),requestId=useRef(0)
 const computed=settings?{...settings,...override}:undefined
 const chats=models.filter(m=>m.kind==='chat').sort((a,b)=>(a.size_bytes??Infinity)-(b.size_bytes??Infinity))
 const selected=model?(chats.find(m=>m.name===model)?.name??''):(chats[0]?.name??'')
 useEffect(()=>{if(selected)selectModel(selected)},[selected,selectModel])
 const signalRef=useRef(signal);signalRef.current=signal
 async function load(id:string){const sequence=++requestId.current;setLoading(true);setError('');setConfirmClear(false);setTitle(null);setCopied(-1);try{const c=await api<Conversation>('/conversations/'+id);if(alive.current&&requestId.current===sequence){setCurrent(c);setInitialId(c.id)}}catch(e){if(alive.current&&requestId.current===sequence)setError(errorMessage(e))}finally{if(alive.current&&requestId.current===sequence)setLoading(false)}}
 async function lists(){const data=await api<Conversation[]>('/conversations');if(alive.current)setList(data);return data}
 useEffect(()=>{
   alive.current=true
   if(initialModel)setInitialId('')
   lists().then(data=>{
     if(!alive.current)return
     const id=initialModel?undefined:data.find(c=>c.id===initialId)?.id??data[0]?.id
     if(id)return load(id)
     setLoading(false)
   }).catch(e=>{if(alive.current){setError(errorMessage(e));setLoading(false)}})
   return()=>{
     alive.current=false
     controller.current?.abort()
     if(activeId.current){signalRef.current('idle');void post('/conversations/'+activeId.current+'/stop',{}).catch(()=>undefined)}
   }
 },[])
 useEffect(()=>{if(!working)return;const start=performance.now(),timer=setInterval(()=>{if(!document.hidden)setElapsed((performance.now()-start)/1000)},250);return()=>clearInterval(timer)},[working])
 async function create(){const c=await post<Conversation>('/conversations',{});if(!alive.current)return c;setTitle(null);setCurrent({...c,messages:[]});setInitialId(c.id);setList(prev=>[c,...prev.filter(x=>x.id!==c.id)]);setConfirmClear(false);return c}
 async function generate(regenerate=false){
   if(working||loading||controller.current||!selected||!computed||(!regenerate&&!prompt.trim()))return
   follow.current=true;const ctrl=new AbortController();controller.current=ctrl;setUsage(null);setWorking(true);setError('');setDraft('');setElapsed(0)
   signal('thinking',{model:selected});let received=false
   let responseText='',paint=0
   const value=prompt.trim();let id=current?.id
   try {
    if(!id) id=(await create()).id
    if(!alive.current||ctrl.signal.aborted)return
    activeId.current=id
    if(!regenerate){setCurrent(c=>c?{...c,messages:[...c.messages??[],{role:'user',content:value}]}:c);setPrompt('')}
    else setCurrent(c=>c?{...c,messages:c.messages?.slice(0,-1)}:c)
    const {temperature,num_ctx,num_predict,history_turns,system_prompt,num_gpu}=computed
    const response=await fetch('/api/conversations/'+id+'/generate',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({model:selected,prompt:regenerate?'':value,regenerate,temperature,num_ctx,num_predict,history_turns,system_prompt,num_gpu})})
    if(!response.ok)throw new Error(await responseError(response))
    if(!response.body)throw new Error('The engine returned an empty stream.')
    await readStream(response.body,e=>{
      if(!alive.current)return
      if(e.type==='text'){
        if(!received){received=true;signal('generating',{model:selected})}
        responseText+=e.text
        if(!paint)paint=requestAnimationFrame(()=>{paint=0;if(alive.current)setDraft(responseText)})
      }
      if(e.type==='done')signal('completed',{model:selected})
      if(e.type==='usage')setUsage(e)
    })
   }catch(e){if(alive.current&&!ctrl.signal.aborted){signal('error',{model:selected});setError(errorMessage(e));if(!regenerate)setPrompt(value)}}
   finally{cancelAnimationFrame(paint);controller.current=null;activeId.current='';if(alive.current){setWorking(false);setDraft('');if(id)try{const c=await api<Conversation>('/conversations/'+id);if(alive.current)setCurrent(c);await lists()}catch(e){if(alive.current)setError(errorMessage(e))}refresh()}}
 }
 async function stop(){const id=activeId.current;if(!id){controller.current?.abort();signal('idle');return}try{await post('/conversations/'+id+'/stop',{});notify('Generation stopped')}catch(e){setError(errorMessage(e))}finally{signal('idle');controller.current?.abort()}}
 async function clear(){if(!current)return;try{await post('/conversations/'+current.id+'/clear',{});await load(current.id);await lists();notify('Conversation cleared');refresh()}catch(e){setError(errorMessage(e))}}
 const msgs=current?.messages??[]
 const latest=msgs.filter(m=>m.role==='assistant').at(-1)?.metrics
 const selectedInfo=chats.find(m=>m.name===selected)
 return <div className={'aw-playground '+(inspector?'':'aw-inspector-hidden')} data-history-open={historyOpen} data-phase={phase}>
   <aside id="chat-history" hidden={!historyOpen} className="aw-history aw-pane" aria-label="Conversation history">
     <header className="aw-pane-head"><h2><History size={15}/>History</h2><button className="aw-mini-button" disabled={working||loading} onClick={()=>create().catch(e=>setError(errorMessage(e)))}><Plus size={14}/>New</button></header>
     <div className="aw-history-scroll">{list.map(c=><button key={c.id} className={c.id===current?.id?'current':''} aria-current={c.id===current?.id?'true':undefined} disabled={working||loading} title={c.title} onClick={()=>load(c.id)}><MessageSquare size={15}/><span>{c.title}</span></button>)}{!list.length&&!loading&&<p className="aw-note">Saved conversations appear here.</p>}</div>
     <label className="aw-mobile-history"><span className="sr-only">Load conversation</span><select disabled={working||loading} value={current?.id??''} onChange={e=>load(e.target.value)}>{!current&&<option value="">New conversation</option>}{list.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label>
   </aside>
   <section className="aw-conversation aw-pane">
     <header className="aw-pane-head"><div className="aw-session-name"><i className={'aw-light '+(working?'active':'')}/><h2 title={current?.title}>{current?.title||'New conversation'}</h2></div><div className="aw-controls">
       <button className="icon-btn" aria-label="Toggle conversation history" aria-expanded={historyOpen} aria-controls="chat-history" title={historyOpen?'Hide conversation history':'Show conversation history'} onClick={()=>setHistoryOpen(open=>!open)}><History size={16}/></button>
       <button className="icon-btn" aria-label="Rename conversation" title="Rename conversation" disabled={!current||working} onClick={()=>setTitle(current?.title??'')}><Pencil size={14}/></button>
       <button className="icon-btn" title="Clear conversation" disabled={!current||working||!msgs.length} aria-label="Clear conversation" onClick={()=>setConfirmClear(true)}><Trash2 size={14}/></button>
       <button className="icon-btn" aria-expanded={inspector} aria-controls="generation-panel" aria-label="Toggle inference telemetry" title="Toggle inference telemetry" onClick={()=>setInspector(v=>!v)}><PanelRight size={16}/></button>
     </div></header>
     {title!==null&&<form className="rename-form" onSubmit={e=>{e.preventDefault();rename()}}><Field label="Conversation title"><input autoFocus required maxLength={120} value={title} onChange={e=>setTitle(e.target.value)}/></Field><button className="secondary compact">Save title</button><button className="text-button" type="button" onClick={()=>setTitle(null)}>Cancel</button></form>}
     {confirmClear&&<div className="confirm">Clear all turns in this conversation?<button className="secondary compact" onClick={clear}>Clear turns</button><button className="text-button" onClick={()=>setConfirmClear(false)}>Cancel</button></div>}
     <ErrorBox message={error}/>
     <div className="transcript aw-transcript" ref={transcript} onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<60}} aria-busy={working}>
       {loading?<Loading/>:!msgs.length&&!working?<div className="aw-chat-empty"><span className="aw-chat-symbol"><Waves size={30}/></span><h3>Start a local conversation</h3><p>{selected||'Choose an installed chat model'}{selected?' is selected.':''}</p>
       {selected&&<div className="aw-starters" aria-label="Prompt starters">{starters.map(s=><button type="button" key={s.title} disabled={!!prompt.trim()} onClick={()=>{setPrompt(s.prompt);composer.current?.focus()}}>{s.title}<ArrowUp size={13} aria-hidden="true"/></button>)}</div>}</div>:msgs.map((m,i)=><SavedMessage m={m} i={i} key={i} copied={copied===i} copy={copy}/>)}
       {working&&<article className="message aw-message assistant incoming"><div className="message-heading"><b><i className="aw-light active"/>{draft?'Generating':'Awaiting first token'}</b><span className="mono">{num(elapsed)}s</span></div><p className="prewrap">{draft}</p>{usage&&<div className="stats-inline"><span>{num(usage.tokens,0)} received tokens</span><span>{num(usage.received_tokens_per_second)} tok/s received</span></div>}</article>}
     </div>
     {msgs.at(-1)?.role==='assistant'&&!working&&<div className="chat-tools"><button className="text-button" disabled={!selected||!computed} onClick={()=>generate(true)}><RefreshCw size={13}/>Regenerate response</button></div>}
     <form className="aw-composer" onSubmit={e=>{e.preventDefault();generate()}}><textarea ref={composer} aria-label="Message" placeholder="Message your local model…" value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={24000} onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();generate()}}}/><div className="composer-foot"><span className="aw-caption"><Cpu size={13}/>{selected||'Local inference'}</span>{working?<button type="button" className="secondary compact" onClick={stop}><Square size={12}/>Stop</button>:<button className="aw-send" disabled={!prompt.trim()||!selected||!computed||loading}><ArrowUp size={15}/>Send</button>}</div></form>
   </section>
   {inspector&&<aside id="generation-panel" className="aw-inspector aw-pane settings-pane">
      <header className="aw-pane-head"><h2><Activity size={15}/>Generation</h2></header>
      <div className="aw-core-stage"><Suspense fallback={null}><NeuralCore compact/></Suspense><span className="aw-phase">{({idle:'Idle',thinking:'Loading',generating:'Generating',completed:'Complete',error:'Error',benchmarking:'Benchmarking'})[phase]}</span></div>
      <div className="aw-inspector-body"><Field label="Local model"><select aria-label="Local model" value={selected} disabled={working} onChange={e=>setModel(e.target.value)}>{!selected&&<option value="">{chats.length?'Choose an installed model':'No chat model available'}</option>}{chats.map(m=><option key={m.name}>{m.name}</option>)}</select></Field>
        {selectedInfo&&<div className="aw-tags"><code>{selectedInfo.parameters||'Unknown parameters'}</code><code>{selectedInfo.quantization||'Unknown quantization'}</code></div>}
        {computed&&<><Field label={'Temperature · '+computed.temperature}><input type="range" step=".1" min="0" max="2" disabled={working} value={computed.temperature} onChange={e=>setOverride(p=>({...p,temperature:+e.target.value}))}/></Field><button className="aw-settings-toggle" aria-expanded={controls} onClick={()=>setControls(!controls)}><SlidersHorizontal size={13}/>Advanced controls<ChevronDown size={13}/></button>{controls&&<div className="aw-advanced-fields"><Field label="Context window"><input type="number" min="512" max="32768" value={computed.num_ctx} onChange={e=>setOverride(p=>({...p,num_ctx:+e.target.value}))}/></Field><Field label="Output token limit"><input type="number" min="1" max={Math.min(4096,computed.num_ctx-1)} value={computed.num_predict} onChange={e=>setOverride(p=>({...p,num_predict:+e.target.value}))}/></Field><Field label="System prompt"><textarea value={computed.system_prompt} maxLength={8000} onChange={e=>setOverride(p=>({...p,system_prompt:e.target.value}))}/></Field></div>}</>}
        <div className="aw-last-run"><h3>{working?'Active request':'Last response'}</h3><dl><div><dt>{working?'Elapsed':'Latency'}</dt><dd>{num(working?elapsed:latest?.total_duration,2)} s</dd></div><div><dt>{working?'Received rate':'Generation rate'}</dt><dd>{num(working?usage?.received_tokens_per_second:latest?.tokens_per_sec)} tok/s</dd></div><div><dt>Output tokens</dt><dd>{num(working?usage?.tokens:latest?.tokens_generated,0)}</dd></div></dl></div>
      </div>
   </aside>}
 </div>
}

