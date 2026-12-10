import {useState} from 'react'
import type {CSSProperties} from 'react'
import Observatory from './Observatory'
import {Activity, ArrowUpRight, Box, ChevronRight, CircuitBoard, Cpu, Database, FlaskConical, Layers3, MemoryStick, MessageSquare, Info} from 'lucide-react'
import type {Metrics,Model,Overview as OverviewData,WorkspaceActions} from './types'
import {num,when} from './api'
import {Empty,Panel} from './ui'
import {AnimatedCounter,FadeReveal,GlowBorder,HoverLift,LiveSparkline,ScrollReveal,StaggerContainer,StatusPulse} from './motion-kit'


const palette=['violet','cyan','mint','amber']
export function ModelIcon({model,index}:{model:Model;index:number}) {
 const Icon=model.kind==='embedding'?Database:Box
 return <span className={'model-icon '+palette[index%palette.length]}><Icon size={18}/></span>
}
type Props=WorkspaceActions & {overview?:OverviewData;history:Metrics[];quiet:boolean;openChat:(id:string)=>void;openReport:(id:string)=>void}
export default function Overview({overview,history,go,openChat,openReport}:Props) {
 const [expanded,setExpanded]=useState('')
 const models=overview?.models??[],metrics=overview?.metrics,hw=overview?.hardware
 const chat=models.filter(m=>m.kind==='chat'),embedding=models.filter(m=>m.kind==='embedding')
 const connected=!!overview?.connected,hasSample=!!metrics
 const gpuPct=(m:Metrics)=>m.gpu_used_mb!=null&&m.gpu_total_mb?100*m.gpu_used_mb/m.gpu_total_mb:null
 const ramTotal=hw?.ram_total_gb??null
 const cards=[
   {label:'CPU utilization',icon:Cpu,value:metrics?.cpu_percent??null,digits:0,unit:'%',sub:hw?.cpu||'System processor',ratio:metrics?.cpu_percent,values:history.map(m=>m.cpu_percent),color:'var(--aura-accent)',tip:'CPU use across the system, measured during the sampling interval.'},
   {label:'System memory',icon:MemoryStick,value:ramTotal!=null&&metrics?.ram_percent!=null?ramTotal*metrics.ram_percent/100:null,digits:1,unit:ramTotal!=null?'/ '+num(ramTotal,1)+' GiB':'GiB',sub:'Host RAM in use',ratio:metrics?.ram_percent,values:history.map(m=>m.ram_percent),color:'var(--aura-sage)',tip:'Total host memory minus available memory. Shared with local model workloads.'},
   {label:'GPU memory',icon:CircuitBoard,value:metrics?.gpu_used_mb!=null?metrics.gpu_used_mb/1024:null,digits:1,unit:metrics?.gpu_total_mb?'/ '+num(metrics.gpu_total_mb/1024,1)+' GiB':'GiB',sub:hw?.gpu||'Device measurement unavailable',ratio:metrics?gpuPct(metrics):null,values:history.map(gpuPct),color:'var(--aura-clay)',tip:'Device-wide GPU memory in use, including other applications.'}
 ]
 return <>
 <Observatory overview={overview} go={go}/>
 <section aria-labelledby="telemetry-title" className="aura-telemetry"><div className="region-heading"><h2 id="telemetry-title"><Activity size={18}/>System telemetry</h2><span className="sample-note"><StatusPulse online={hasSample}/>{hasSample?'Live':'Waiting'} <i/> 5 s interval</span></div>
 <StaggerContainer className="aura-metrics">{cards.map(({icon:Icon,...c})=><FadeReveal key={c.label}><HoverLift><GlowBorder className="reading"><article style={{'--tone':c.color} as CSSProperties}>
    <div className="reading-heading"><span className="reading-icon"><Icon size={16}/></span><h3>{c.label}</h3><button className="metric-help" aria-label={c.label+' details'}><Info size={13}/><span role="tooltip">{c.tip}</span></button></div>
    <div className="reading-value"><strong><AnimatedCounter value={c.value} digits={c.digits}/></strong><span>{c.unit}</span><LiveSparkline values={c.values} color={c.color}/></div>
    <div className="reading-track"><i style={{width:Math.min(100,c.ratio??0)+'%'}}/></div>
    <div className="reading-detail" title={c.sub}>{c.sub}</div>
 </article></GlowBorder></HoverLift></FadeReveal>)}</StaggerContainer></section>
 <ScrollReveal>
 <div className="overview-columns"><Panel title="Model inventory" action={<span className="count">{overview?.connected?models.length:'—'} installed</span>}>
 {models.length===0?<Empty>{overview?.connected?'No models installed.':'Model discovery is unavailable.'}</Empty>:<div className="model-list">{models.map((m,i)=><div className="model-item" key={m.name}><button className="model-row" aria-expanded={expanded===m.name} onClick={()=>setExpanded(expanded===m.name?'':m.name)}><ModelIcon model={m} index={i}/><div className="model-info"><b>{m.name}</b><small>{m.kind==='chat'?'Conversation':m.kind==='embedding'?'Embedding':'Capability unknown'} · {m.parameters||'Unknown size'}</small></div><span className="quant">{m.quantization||'—'}</span><small className="model-size">{m.size_bytes?num(m.size_bytes/1e9)+' GB':'—'}</small><ChevronRight size={14}/></button>{expanded===m.name&&<div className="model-extra"><span>{m.running==null?'Runtime unknown':m.running?'Loaded in memory':'Installed locally'}</span><code>{m.digest||'Digest unavailable'}</code><span>{(()=>{const s=overview?.reports.flatMap(r=>r.summary??[]).find(s=>s.model===m.name);return s?.tokens_per_second_mean!=null?`${num(s.tokens_per_second_mean)} tok/s in latest recorded run`:'No measured generation rate available'})()}</span></div>}</div>)}</div>}
 <div className="panel-foot"><Layers3 size={14}/>{chat.length} conversational · {embedding.length} embedding</div></Panel>
 <Panel title="Recent activity" action={<button className="all-reports" onClick={()=>go('Reports')}>View reports <ArrowUpRight size={13}/></button>}><div className="activity-list">
 {overview?.reports.slice(0,3).map(r=><button key={r.id} onClick={()=>openReport(r.id)}><span className="activity-icon"><FlaskConical size={16}/></span><span><b>{r.kind[0].toUpperCase()+r.kind.slice(1)} report</b><small>{when(r.created_at)}</small></span><ArrowUpRight size={14}/></button>)}
 {overview?.conversations.slice(0,3).map(c=><button key={c.id} onClick={()=>openChat(c.id)}><span className="activity-icon"><MessageSquare size={16}/></span><span><b>{c.title}</b><small>Saved conversation</small></span><ArrowUpRight size={14}/></button>)}
 {!overview?.reports.length&&!overview?.conversations.length&&<Empty>Saved conversations and experiment reports appear here.</Empty>}</div></Panel></div></ScrollReveal></>
}

